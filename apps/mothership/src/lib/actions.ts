import { clamp } from '@dice-jar/clamp';
import { pad } from '@dice-jar/pad';
import { netMode, roll, rollNotation, type RollMode } from '@dice-jar/dice';
import { MAX_TOTAL } from '@dice-jar/firebase/limits';
import { MAX_CREDITS, MAX_GEAR, MAX_INJURIES, MAX_LINE, MAX_PROSE, type Character } from '@/model/character';
import {
  check as checkResult,
  clampStress,
  injuryAt,
  maxWounds,
  rollD10Row,
  panics,
  rollD100Row,
  save,
  stat,
  stimpak,
  takeHealth,
} from '@/rules';
import { SAVES, STATS, type Save, type Stat } from '@/rules/data/classes';
import { INJURY_NAMES, type InjuryType } from '@/rules/data/injuries';
import { PANIC } from '@/rules/data/panic';
import { MAX_LIST, type Ship } from '@/model/ship';
import { MEGADAMAGE } from '@/rules/data/ships';
import { battle, mdmgDealt, navigationOffline, takeMegadamage, weaponsOffline } from '@/rules/ships';
import type { Command, ShipCommand, ShipStat, Weapon } from './command';

// What a button press or a command does to the sheet: the log line, the roll to keep in the crew log, and the fields to change.
// The buttons and the command line both call these, so a roll gives one result whichever way it is made.

type Rng = () => number;
export interface Outcome {
  line: string;
  label: string;
  total: number;
  set?: Partial<
    Pick<Character, 'stress' | 'minStress' | 'conditions' | 'health' | 'wounds' | 'gear' | 'injuries' | 'stimpaks' | 'doses' | 'credits'>
  >;
  /** A line for the sheet that typed it, kept off the crew log. */
  error?: true;
  /** A failed Panic Check shakes the heart monitor. */
  jolt?: true;
  /** A plain change from a button, kept out of the crew log. A typed command is logged all the same. */
  quiet?: true;
}

const isStat = (k: Stat | Save): k is Stat => (STATS as readonly string[]).includes(k);
const MARK = { adv: ' [+]', dis: ' [-]', normal: '' } as const;
/** p. 19.1: with Advantage, roll twice and keep the better result; with Disadvantage, the worse. `rank` is higher for a better result. */
const withMode = <T>(mode: RollMode, once: () => T, rank: (t: T) => number) => {
  const a = once();
  if (mode === 'normal') return { kept: a, dropped: undefined };
  const b = once();
  return rank(a) >= rank(b) === (mode === 'adv') ? { kept: a, dropped: b } : { kept: b, dropped: a };
};
// The Warden rolls the Death Save in secret, so the log only calls for it (PSG p. 29.2).
const deathOr = (dying: boolean, otherwise: string) => (dying ? ' WARDEN MAKES A DEATH SAVE.' : otherwise);

type Roll = { r: number; success: boolean; critical: boolean };
// Best to worst: Critical Success, Success, Failure, Critical Failure.
const checkRank = (t: Roll) => (t.success ? 2 : 0) + (t.critical ? (t.success ? 1 : -1) : 0);

/** pp. 18-19: 1d100 under a target, and the start of its log line. */
const rollUnder = (label: string, target: number, rng: Rng, mode: RollMode, rank: (t: Roll) => number) => {
  const rollOnce = () => {
    const r = rollD100Row(rng);
    return { r, ...checkResult(target, r) };
  };
  const { kept, dropped } = withMode(mode, rollOnce, rank);
  const { r, critical } = kept;
  return {
    ...kept,
    head: `${label}${MARK[mode]} ${pad(r, 2)} VS ${target}${dropped ? `, ${pad(dropped.r, 2)} DROPPED` : ''}. ${critical ? 'CRITICAL ' : ''}`,
  };
};

/** p. 20.1: the Stress the sheet keeps and the change for the log. Minimum Stress can cut a drop short, and Stress past 20 comes off a Stat or Save. */
const stressTo = (c: Character, wanted: number) => {
  const stress = clampStress(c, wanted);
  const change = stress === c.stress ? 'STRESS UNCHANGED.' : `STRESS ${stress > c.stress ? '+' : '-'}${Math.abs(stress - c.stress)}.`;
  return { stress, note: wanted > 20 ? `${change} STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY ${wanted - 20}.` : change };
};

/** A failed check or save adds 1 Stress, and a Critical Failure calls for a Panic Check (pp. 19.1, 20.1). */
const failed = (c: Character, head: string, critical: boolean, label: string, r: number): Outcome => {
  const { stress, note } = stressTo(c, c.stress + 1);
  return { line: `${head}FAILURE. ${note}${critical ? ' MAKE A PANIC CHECK.' : ''}`, label, total: r, set: { stress } };
};

/** Marks a command that changes nothing, which the crew log does not need. */
const same = (unchanged: boolean) => unchanged && { error: true as const };

/** pp. 18-19: a Stat Check or Save on 1d100. */
// shortcut: no Skill bonus is added (p. 19.1), so the player adds a relevant Skill to the target by hand, upgrade when ROLL can name a Skill.
export const check = (c: Character, key: Stat | Save, rng: Rng = Math.random, mode: RollMode = 'normal'): Outcome => {
  const label = isStat(key) ? key.toUpperCase() : `${key.toUpperCase()} SAVE`;
  const { r, success, critical, head } = rollUnder(label, isStat(key) ? stat(c, key) : save(c, key), rng, mode, checkRank);
  if (success) return { line: `${head}SUCCESS.`, label, total: r };
  return failed(c, head, critical, label, r);
};

/**
 * Shipbreaker's Toolkit p. 6: a ship's Stat Check on 1d100, as a character's. A failure gives everyone aboard 1 Stress, and a Critical
 * Failure a Panic Check. In a Battle Check (p. 35) a failure costs the ship 1 MDMG (2 on a Critical), and a success deals its Megadamage,
 * doubled on a Critical. No weapons or Weapons offline fail it at once; Navigation offline allows no Thrusters Check.
 */
// shortcut: Stress, Panic Checks and the ship's own MDMG stay in the log for the crew to apply, upgrade when one roll can change other sheets.
export const shipCheck = (s: Ship, key: ShipStat, rng: Rng = Math.random, mode: RollMode = 'normal'): ShipOutcome => {
  const label = key.toUpperCase();
  if (key === 'thrusters' && navigationOffline(s)) return { line: 'NAVIGATION OFFLINE: NO THRUSTERS CHECK.', label, total: 0, error: true };
  const aboard = (critical: boolean) => `EVERYONE ABOARD GAINS 1 STRESS${critical ? ' AND MAKES A PANIC CHECK' : ''}.`;
  const hurt = (critical: boolean) => (key === 'battle' ? ` THIS SHIP TAKES ${critical ? 2 : 1} MDMG.` : '');
  if (key === 'battle' && (!s.weapons.length || weaponsOffline(s))) {
    const why = s.weapons.length ? 'WEAPONS OFFLINE' : 'NO WEAPONS';
    return { line: `BATTLE: ${why}. AUTOMATIC FAILURE. ${aboard(false)}${hurt(false)}`, label, total: 0 };
  }
  const target = key === 'battle' ? battle(s) : s[key];
  const { r, success, critical, head } = rollUnder(label, target, rng, mode, checkRank);
  if (!success) return { line: `${head}FAILURE. ${aboard(critical)}${hurt(critical)}`, label, total: r };
  if (key !== 'battle') return { line: `${head}SUCCESS.`, label, total: r };
  const dice = mdmgDealt(s);
  if (!dice) return { line: `${head}SUCCESS. DEALS NO MDMG.`, label, total: r };
  const dealt = roll(dice, rng).total * (critical ? 2 : 1);
  return { line: `${head}SUCCESS. DEALS ${dealt} MDMG (${dice.toUpperCase()}${critical ? ' X2' : ''}).`, label, total: r };
};

/**
 * Shipbreaker's Toolkit p. 35: a hit of `hit` MDMG against the Hull, and the effect of the new Megadamage total. At 06 life support goes
 * offline, and the O2 left is rolled once: 1d10 x the maximum crew capacity.
 */
/** p. 35: at 06 life support goes offline, and the O2 left is rolled once: 1d10 x the maximum crew capacity. */
const lifeSupport = (s: Ship, megadamage: number, rng: Rng) => {
  if (megadamage < 6 || s.oxygen >= 0) return null;
  const r = roll('1d10', rng).total;
  return { oxygen: r * s.crewMax, note: `LIFE SUPPORT OFFLINE: O2 ${r} X ${s.crewMax} CREW = ${r * s.crewMax}.` };
};

export const hitShip = (s: Ship, hit: number, rng: Rng = Math.random): ShipOutcome => {
  const after = takeMegadamage(s, hit);
  const set: ShipOutcome['set'] = after;
  const hull = !s.hull ? '' : after.hull === s.hull ? ' HULL HOLDS.' : ' HULL BREAKS.';
  let line = `HIT FOR ${hit} MDMG.${hull}`;
  if (after.megadamage > s.megadamage)
    line += ` MEGADAMAGE ${pad(after.megadamage, 2)}: ${MEGADAMAGE[after.megadamage]!.name.toUpperCase()}`;
  const o2 = lifeSupport(s, after.megadamage, rng);
  if (o2) {
    set.oxygen = o2.oxygen;
    line += `. ${o2.note}`;
  }
  return { line, label: 'MDMG', total: hit, set };
};

/** p. 20.2: a Rest Save on the worst Save. A success lowers Stress by the ones digit rolled; a failure adds 1. */
export const rest = (c: Character, rng: Rng = Math.random, mode: RollMode = 'normal'): Outcome => {
  const worst = SAVES.reduce((a, b) => (save(c, b) < save(c, a) ? b : a));
  const label = 'REST SAVE';
  // The book says only to keep the better result (p. 19.1); this reading ranks a success by the Stress it removes, then a Critical, and a failure as a check.
  const relief = (t: Roll) => clamp(t.r % 10, 0, c.stress - c.minStress);
  const rank = (t: Roll) => (t.success ? 100 + 10 * relief(t) + (t.critical ? 1 : 0) : checkRank(t));
  const { r, success, critical, head } = rollUnder(`${label} (${worst.toUpperCase()})`, save(c, worst), rng, mode, rank);
  if (!success) return failed(c, head, critical, label, r);
  const { stress, note } = stressTo(c, c.stress - (r % 10));
  return { line: `${head}SUCCESS. ${note}`, label, total: r, set: { stress } };
};

const WORKING_MAX = 60;
const short = (t: string) => (t.length > WORKING_MAX ? `${t.slice(0, WORKING_MAX)}...` : t);

/** The terminal's free roller: any dice notation, for rolls the sheet has no button for. The crew log is shared and permanent, so a long working stays out of it. */
/** Any dice, from either terminal. */
export const rollDice = (expr: string, rng: Rng = Math.random): Pick<Outcome, 'line' | 'label' | 'total' | 'error'> => {
  const r = rollNotation(expr, rng);
  if (!r.ok) return { line: `${r.error.toUpperCase()} TRY ROLL 1D20.`, label: 'DICE', total: 0, error: true };
  const { notation, total, breakdown } = r.outcome;
  if (Math.abs(total) > MAX_TOTAL) return { line: 'THAT TOTAL IS TOO LARGE FOR THE LOG.', label: 'DICE', total: 0, error: true };
  const dice = breakdown.replace(/[[\]]/g, '');
  const working = dice === String(total) || dice.length > WORKING_MAX ? '' : `${dice} = `;
  return { line: `ROLL ${short(notation.toUpperCase())}: ${working}${total}.`, label: 'DICE', total };
};

/** p. 21: the Panic table row, and what it changes on the sheet. */
const panicRow = (c: Character, r: number, rng: Rng) => {
  const row = PANIC[r - 1]!;
  const minStress = Math.min(20, c.minStress + (row.minStress ?? 0));
  const relief = row.relief ? roll(row.relief, rng).total : 0;
  const { stress, note } = stressTo({ ...c, minStress }, c.stress + (row.gain ?? 0) - relief);
  const condition = row.condition && `${row.name}: ${row.text.replace('Gain a new Condition: ', '')}`;
  // An entry is the Condition when it is the name alone or before a colon, dash, period or bracket of either kind; "Frightened of dogs" is not.
  // shortcut: a comma clause that starts with the name, as in "Hates the dark, frightened.", reads as a list entry, upgrade when Conditions is a list.
  const has =
    row.condition &&
    c.conditions
      .split(/[\n,;]/)
      .some((l) => new RegExp(`^[-*•]?\\s*${row.name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\s*(?:$|[:\\-–.([])`, 'i').test(l.trim()));
  const conditions = condition && !has ? `${c.conditions}${c.conditions && !c.conditions.endsWith('\n') ? '\n' : ''}${condition}` : '';
  const fits = conditions.length <= MAX_PROSE;
  const set: Outcome['set'] = {
    ...(minStress !== c.minStress && { minStress }),
    ...((stress !== c.stress || minStress !== c.minStress) && { stress }),
    ...(conditions && fits && { conditions }),
  };
  const raised = minStress - c.minStress;
  // What the sheet did where it differs from the book's text, or what the book leaves to a roll.
  const notes = [
    raised < (row.minStress ?? 0) && (raised ? `MINIMUM STRESS +${raised}, TO 20.` : 'MINIMUM STRESS ALREADY 20.'),
    (row.gain || relief || stress !== c.stress) && note,
    has ? 'ALREADY ON THE SHEET.' : !fits && 'CONDITIONS FULL. ADD IT BY HAND.',
  ].filter(Boolean);
  return {
    text: [`${pad(r, 2)} ${row.name.toUpperCase()}. ${row.text.toUpperCase()}`, ...notes].join(' '),
    set: Object.keys(set).length ? set : undefined,
  };
};

/** p. 21: a Panic Check on 1d20 against current Stress. */
export const panicCheck = (c: Character, rng: Rng = Math.random, mode: RollMode = 'normal'): Outcome => {
  // The book does not rank two panics (p. 19.1); this reading keeps the lower row, since Heart attack and Retire end the table.
  const rank = (t: number) => (panics(c.stress, t) ? -t : t);
  const { kept: r, dropped } = withMode(mode, () => roll('1d20', rng).total, rank);
  const head = `PANIC CHECK${MARK[mode]} ${r} VS STRESS ${c.stress}${dropped ? `, ${dropped} DROPPED` : ''}. `;
  if (!panics(c.stress, r)) return { line: `${head}YOU HOLD IT TOGETHER.`, label: 'PANIC CHECK', total: r };
  const { text, set } = panicRow(c, r, rng);
  return { line: `${head}PANIC. ${text}`, label: 'PANIC CHECK', total: r, jolt: true, ...(set && { set }) };
};

/** p. 20: Stress stays between Minimum Stress and 20. */
export const setStress = (c: Character, to: number): Outcome => {
  const stress = clampStress(c, to);
  const over = to > 20 ? ` STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY ${to - 20}.` : '';
  return {
    line: `STRESS SET TO ${stress}.${over}`,
    label: 'STRESS',
    total: stress,
    set: { stress },
    quiet: true,
    ...same(!over && stress === c.stress),
  };
};

/** pp. 19-20, 21, 29: Minimum Stress starts at 2, and Panic results and Wounds change it. Stress never sits under it. */
export const setMinStress = (c: Character, to: number): Outcome => {
  const minStress = clamp(to, 0, 20);
  return {
    line: `MINIMUM STRESS SET TO ${minStress}.`,
    label: 'MINIMUM STRESS',
    total: minStress,
    set: { minStress, stress: Math.max(c.stress, minStress) },
    quiet: true,
    ...same(minStress === c.minStress && c.stress >= minStress),
  };
};

const sentence = (t: string) => t[0]!.toUpperCase() + t.slice(1);

/** p. 29: a d10 on one column of the Wound table. The result is kept on the sheet, and an awesome scar raises Minimum Stress. */
export const rollInjury = (c: Character, type: InjuryType, rng: Rng = Math.random): Outcome => {
  const r = rollD10Row(rng);
  const hit = injuryAt(type, r);
  const line = `${INJURY_NAMES[type]} ${pad(r, 2)}: ${hit.text.toUpperCase()} ${hit.severity}.`;
  if (c.injuries.length >= MAX_INJURIES)
    return { line: `${line} INJURY LIST FULL. HEAL ONE TO KEEP THIS.`, label: 'WOUND TABLE', total: r };
  const minStress = Math.min(20, c.minStress + hit.minStress);
  return {
    line,
    label: 'WOUND TABLE',
    total: r,
    set: {
      injuries: [...c.injuries, `${sentence(type)}: ${hit.text}`],
      ...(hit.minStress && { minStress, stress: Math.max(c.stress, minStress) }),
    },
  };
};

/** The injury list loses the first entry the text matches. */
export const healInjury = (c: Character, what: string): Outcome => {
  const at = c.injuries.findIndex((i) => i.toLowerCase().includes(what.toLowerCase()));
  if (at < 0) return { line: `NO INJURY MATCHES ${what.toUpperCase()}.`, label: 'WOUND TABLE', total: c.injuries.length, error: true };
  const injuries = c.injuries.filter((_, i) => i !== at);
  return {
    line: `HEALED ${c.injuries[at]!.toUpperCase()}${c.injuries[at]!.includes('+1 Minimum Stress') ? ' MINIMUM STRESS STAYS. USE MIN -1.' : ''}`,
    label: 'WOUND TABLE',
    total: injuries.length,
    set: { injuries },
    quiet: true,
  };
};

/** p. 28.2: Health at zero gives a Wound. */
export const setHealth = (c: Character, to: number): Outcome => {
  const { health, wounds, wounded } = takeHealth(c, to);
  if (!wounded)
    return { line: `HEALTH SET TO ${health}.`, label: 'HEALTH', total: health, set: { health }, quiet: true, ...same(health === c.health) };
  const max = maxWounds(c);
  return {
    line: `HEALTH AT ZERO. WOUND ${wounds} OF ${max}.${deathOr(wounds >= max, ' ROLL ON WOUND TABLE. HEALTH RESET.')}`,
    label: 'HEALTH',
    total: health,
    set: { health, wounds },
  };
};

/** p. 29.2: a Wound, and at Max Wounds a Death Save. */
export const takeWound = (c: Character): Outcome => {
  const max = maxWounds(c);
  const wounds = Math.min(max, c.wounds + 1);
  return {
    line: `WOUND TAKEN. ${wounds} OF ${max}.${deathOr(wounds >= max, ' ROLL ON WOUND TABLE.')}`,
    label: 'WOUND',
    total: wounds,
    set: { wounds },
  };
};

export const setWounds = (c: Character, to: number): Outcome => {
  const max = maxWounds(c);
  const wounds = clamp(to, 0, max);
  const line = `WOUNDS SET TO ${wounds} OF ${max}.${deathOr(wounds >= max, '')}`;
  return wounds >= max
    ? { line, label: 'WOUND', total: wounds, set: { wounds } }
    : { line, label: 'WOUND', total: wounds, set: { wounds }, quiet: true, ...same(wounds === c.wounds) };
};

/** p. 2: the weapon's damage dice. */
// shortcut: it rolls and logs, and does not take armor or Health into account, upgrade when the sheet applies damage.
export const damage = (w: Weapon, rng: Rng = Math.random, typed: RollMode = 'normal'): Outcome => {
  // A weapon's own [+] and a typed [-] cancel out (p. 19.1).
  const mode = netMode(w.mode ?? 'normal', typed);
  const { kept: r, dropped } = withMode(
    mode,
    () => roll(w.dmg, rng),
    (t) => t.total,
  );
  const dice = r.breakdown.replace(/[[\]]/g, '').replace(/, | \+ /g, '+');
  const label = `${w.name.toUpperCase()} DAMAGE`;
  // Both marks show when they cancel, so the log says why one die was rolled.
  const mark = w.mode && typed !== 'normal' && mode === 'normal' ? ' [+] [-]' : MARK[mode];
  return {
    line: `${label}${mark} ${w.dmg.toUpperCase()}: ${dice} = ${r.total}${dropped ? `, ${dropped.total} DROPPED` : ''}.`,
    label,
    total: r.total,
  };
};

const STIMPAK = /^stimpaks?(?:\s+(\d{1,3}))?$/i;

/** The kit grows by an item, or by Stimpaks, which are a count. */
export const addItem = (c: Character, what: string): Outcome => {
  const s = STIMPAK.exec(what);
  if (s) {
    const stimpaks = Math.min(99, c.stimpaks + Number(s[1] ?? 1));
    return {
      line: `STIMPAKS ${stimpaks}.`,
      label: 'KIT',
      total: stimpaks,
      set: { stimpaks },
      quiet: true,
      ...same(stimpaks === c.stimpaks),
    };
  }
  if (c.gear.length >= MAX_GEAR) return { line: 'KIT FULL. DROP SOMETHING FIRST.', label: 'KIT', total: c.gear.length, error: true };
  if (what.length > MAX_LINE) return { line: 'ITEM TOO LONG.', label: 'KIT', total: c.gear.length, error: true };
  const gear = [...c.gear, what];
  return { line: `ADDED ${what.toUpperCase()}.`, label: 'KIT', total: gear.length, set: { gear }, quiet: true };
};

/** The kit loses the first item the text matches, or Stimpaks from the count. */
export const dropItem = (c: Character, what: string): Outcome => {
  const s = STIMPAK.exec(what);
  if (s) {
    if (!c.stimpaks) return { line: 'NO STIMPAKS TO DROP.', label: 'KIT', total: 0, error: true };
    const stimpaks = Math.max(0, c.stimpaks - Number(s[1] ?? 1));
    return {
      line: `STIMPAKS ${stimpaks}.`,
      label: 'KIT',
      total: stimpaks,
      set: { stimpaks },
      quiet: true,
      ...same(stimpaks === c.stimpaks),
    };
  }
  const at = c.gear.findIndex((i) => i.toLowerCase().includes(what.toLowerCase()));
  if (at < 0) return { line: `NOTHING IN YOUR KIT MATCHES ${what.toUpperCase()}.`, label: 'KIT', total: c.gear.length, error: true };
  const gear = c.gear.filter((_, i) => i !== at);
  return { line: `DROPPED ${c.gear[at]!.toUpperCase()}.`, label: 'KIT', total: gear.length, set: { gear }, quiet: true };
};

/** pp. 11, 33.3: a stimpak, and past one dose in 24 hours an overdose roll. */
export const takeStimpak = (c: Character, rng: Rng = Math.random): Outcome => {
  const s = stimpak(c, rng);
  const dose =
    s.overdose === null
      ? ''
      : ` DOSE ${s.doses} IN 24 HRS. OVERDOSE ROLL ${s.overdose}${s.deathSave ? ` UNDER ${s.doses}. WARDEN MAKES A DEATH SAVE.` : '. SAFE.'}`;
  // A stimpak heals up to the maximum and never lowers Health that sits above a lowered maximum.
  const health = clamp(c.health + s.heal, c.health, c.healthMax);
  const { stress, note } = stressTo(c, c.stress - 1);
  return {
    line: `STIMPAK. HEALTH +${health - c.health}. ${note} ADVANTAGE ON ALL ROLLS FOR 1D10 MIN.${dose}`,
    label: 'STIMPAK',
    total: s.heal,
    set: {
      health,
      stress,
      stimpaks: Math.max(0, c.stimpaks - 1),
      doses: s.doses,
    },
  };
};

/** p. 6: credits (cr). The sheet holds no debt: debt is owed to lenders and raises Minimum Stress by 1 for each (WOM p. 50.1), so credits never go under 0. */
// shortcut: credits stop at MAX_CREDITS (9,999,999cr), upgrade when a character holds tens of millions.
const setCredits = (c: Character, to: number): Outcome => {
  const held = Math.max(0, c.credits);
  if (to < 0) return { line: `ONLY ${held}CR. CREDITS UNCHANGED.`, label: 'CREDITS', total: held, error: true };
  const credits = Math.min(MAX_CREDITS, to);
  const change = credits - held;
  const note = change ? `CREDITS ${change < 0 ? '-' : '+'}${Math.abs(change)}.` : 'CREDITS UNCHANGED.';
  const cap = to > MAX_CREDITS ? ` CREDITS STOP AT ${MAX_CREDITS}CR.` : '';
  return {
    line: `${note} ${credits}CR.${cap}`,
    label: 'CREDITS',
    total: credits,
    set: { credits },
    quiet: true,
    ...same(!change && !cap),
  };
};

/** The actions a command can name. CLEAR, HELP and errors stay with the terminal. */
export const runCommand = (cmd: Extract<Command, { do: string }>, c: Character, rng: Rng = Math.random): Outcome | null => {
  switch (cmd.do) {
    case 'roll':
      return check(c, cmd.key, rng, cmd.mode);
    case 'dice':
      return rollDice(cmd.expr, rng);
    case 'panic':
      return panicCheck(c, rng, cmd.mode);
    case 'rest':
      return rest(c, rng, cmd.mode);
    case 'stress':
      return setStress(c, cmd.relative ? c.stress + cmd.n : cmd.n);
    case 'min':
      return setMinStress(c, cmd.relative ? c.minStress + cmd.n : cmd.n);
    case 'hp':
      return setHealth(c, cmd.relative ? c.health + cmd.n : cmd.n);
    case 'credits':
      return setCredits(c, cmd.relative ? Math.max(0, c.credits) + cmd.n : cmd.n);
    case 'wound':
      return setWounds(c, c.wounds + cmd.n);
    case 'injury':
      return rollInjury(c, cmd.type, rng);
    case 'heal':
      return healInjury(c, cmd.what);
    case 'add':
      return addItem(c, cmd.what);
    case 'drop':
      return dropItem(c, cmd.what);
    case 'damage':
      return damage(cmd.weapon, rng, cmd.mode);
    default:
      return null;
  }
};

/** What a ship command reports, and the manifest fields it changes. */
export interface ShipOutcome {
  line: string;
  label: string;
  total: number;
  set?: Partial<Pick<Ship, 'hull' | 'megadamage' | 'oxygen' | 'fuel' | 'crew' | 'cargo'>>;
  error?: true;
  quiet?: true;
}

/** p. 35: Megadamage set to a new total, with its effect. A plain change, unless it rolls the O2 left. */
export const setMegadamage = (s: Ship, to: number, rng: Rng = Math.random): ShipOutcome => {
  const megadamage = clamp(to, 0, 9);
  const name = MEGADAMAGE[megadamage]!.name.toUpperCase();
  const line = `MEGADAMAGE SET TO ${pad(megadamage, 2)}: ${name.endsWith('!') ? name : `${name}.`}`;
  const o2 = lifeSupport(s, megadamage, rng);
  if (o2) return { line: `${line} ${o2.note}`, label: 'MDMG', total: megadamage, set: { megadamage, oxygen: o2.oxygen } };
  return { line, label: 'MDMG', total: megadamage, set: { megadamage }, quiet: true, ...same(megadamage === s.megadamage) };
};

/** Shipbreaker's Toolkit: a typed ship command, run with the same rules as the manifest's buttons. */
export const runShipCommand = (cmd: Extract<ShipCommand, { do: string }>, s: Ship, rng: Rng = Math.random): ShipOutcome | null => {
  const to = (n: number, relative: boolean, now: number) => (relative ? now + n : n);
  switch (cmd.do) {
    case 'roll':
      return shipCheck(s, cmd.key, rng, cmd.mode);
    case 'dice':
      return rollDice(cmd.expr, rng);
    case 'hit':
      return hitShip(s, cmd.n, rng);
    case 'mdmg':
      return setMegadamage(s, to(cmd.n, cmd.relative, s.megadamage), rng);
    case 'hull': {
      const hull = clamp(to(cmd.n, cmd.relative, s.hull), 0, s.hullMax);
      return { line: `HULL ${hull} OF ${s.hullMax}.`, label: 'HULL', total: hull, set: { hull }, quiet: true, ...same(hull === s.hull) };
    }
    case 'fuel': {
      // p. 35: with an Emergency fuel leak, every time fuel is spent, 1 more is spent.
      const leak = cmd.relative && cmd.n < 0 && s.megadamage >= 1;
      const fuel = clamp(to(cmd.n - (leak ? 1 : 0), cmd.relative, s.fuel), 0, s.fuelMax);
      const note = leak ? ' EMERGENCY FUEL LEAK: 1 MORE SPENT.' : '';
      return {
        line: `FUEL ${fuel} OF ${s.fuelMax}.${note}`,
        label: 'FUEL',
        total: fuel,
        set: { fuel },
        quiet: true,
        ...same(fuel === s.fuel),
      };
    }
    case 'crew': {
      const crew = clamp(to(cmd.n, cmd.relative, s.crew), 0, s.crewMax);
      return { line: `CREW ${crew} OF ${s.crewMax}.`, label: 'CREW', total: crew, set: { crew }, quiet: true, ...same(crew === s.crew) };
    }
    case 'o2': {
      if (s.oxygen < 0) return { line: 'LIFE SUPPORT IS ONLINE: NO O2 TO TRACK.', label: 'O2', total: 0, error: true };
      const oxygen = clamp(to(cmd.n, cmd.relative, s.oxygen), 0, 99_999);
      return { line: `O2 ${oxygen}.`, label: 'O2', total: oxygen, set: { oxygen }, quiet: true, ...same(oxygen === s.oxygen) };
    }
    case 'add': {
      if (s.cargo.length >= MAX_LIST)
        return { line: 'CARGO FULL. DROP SOMETHING FIRST.', label: 'CARGO', total: s.cargo.length, error: true };
      if (cmd.what.length > MAX_LINE) return { line: 'CARGO LINE TOO LONG.', label: 'CARGO', total: s.cargo.length, error: true };
      const cargo = [...s.cargo, cmd.what];
      return { line: `ADDED ${cmd.what.toUpperCase()} TO CARGO.`, label: 'CARGO', total: cargo.length, set: { cargo }, quiet: true };
    }
    case 'drop': {
      const at = s.cargo.findIndex((c) => c.toLowerCase().includes(cmd.what.toLowerCase()));
      if (at < 0)
        return { line: `NOTHING IN THE CARGO MATCHES ${cmd.what.toUpperCase()}.`, label: 'CARGO', total: s.cargo.length, error: true };
      const cargo = s.cargo.filter((_, i) => i !== at);
      return {
        line: `DROPPED ${s.cargo[at]!.toUpperCase()} FROM CARGO.`,
        label: 'CARGO',
        total: cargo.length,
        set: { cargo },
        quiet: true,
      };
    }
    default:
      return null;
  }
};
