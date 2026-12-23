// Each expectation follows the Player's Survival Guide (PSG) page its rule comes from; the log wording is the design's.
import { describe, expect, it } from 'vitest';
import { MAX_PROSE, newCharacter, type Character } from '@/model/character';
import {
  check,
  damage,
  panicCheck,
  rest,
  runCommand,
  addItem,
  rollDice,
  dropItem,
  healInjury,
  rollInjury,
  setHealth,
  setMinStress,
  setStress,
  setWounds,
  takeWound,
  takeStimpak,
  shipCheck,
  hitShip,
  runShipCommand,
} from './actions';
import { newShip, type Ship } from '@/model/ship';

/** An rng that gives these die faces in turn for dice of `sides`. */
const faces = (sides: number, ...f: number[]) => {
  let i = 0;
  return () => (f[i++]! - 1 + 0.5) / sides;
};
/** An rng that gives these [sides, face] rolls in turn, for dice of different sizes. */
const dice = (...rolls: [number, number][]) => {
  let i = 0;
  return () => {
    const [sides, face] = rolls[i++]!;
    return (face - 1 + 0.5) / sides;
  };
};
const c: Character = {
  ...newCharacter(),
  className: 'marine',
  stats: { strength: 30, speed: 30, intellect: 30, combat: 30 },
  saves: { sanity: 20, fear: 25, body: 20 },
  health: 14,
  healthMax: 18,
  stress: 7,
  loadout: 3,
  stimpaks: 2,
  credits: 500,
  gear: ['Standard Battle Dress (AP 3)', 'Pulse Rifle', 'Infrared Goggles'],
  injuries: [],
};

describe('checks (pp. 18-19)', () => {
  it('succeeds under the target and logs the roll in two digits', () => {
    expect(check(c, 'combat', faces(100, 6))).toEqual({ line: 'COMBAT 05 VS 40. SUCCESS.', label: 'COMBAT', total: 5 });
  });
  it('a failure adds 1 Stress', () => {
    expect(check(c, 'fear', faces(100, 72))).toEqual({
      line: 'FEAR SAVE 71 VS 45. FAILURE. STRESS +1.',
      label: 'FEAR SAVE',
      total: 71,
      set: { stress: 8 },
    });
  });
  it('doubles are a Critical, and a Critical Failure calls for a Panic Check', () => {
    expect(check(c, 'combat', faces(100, 23)).line).toBe('COMBAT 22 VS 40. CRITICAL SUCCESS.');
    expect(check(c, 'combat', faces(100, 56)).line).toBe('COMBAT 55 VS 40. CRITICAL FAILURE. STRESS +1. MAKE A PANIC CHECK.');
  });
  it('Advantage keeps the better of two rolls, Disadvantage the worse (p. 19.1)', () => {
    expect(check(c, 'combat', faces(100, 72, 6), 'adv')).toEqual({
      line: 'COMBAT [+] 05 VS 40, 71 DROPPED. SUCCESS.',
      label: 'COMBAT',
      total: 5,
    });
    expect(check(c, 'combat', faces(100, 6, 23), 'adv').line).toBe('COMBAT [+] 22 VS 40, 05 DROPPED. CRITICAL SUCCESS.');
    expect(check(c, 'combat', faces(100, 6, 72), 'dis')).toEqual({
      line: 'COMBAT [-] 71 VS 40, 05 DROPPED. FAILURE. STRESS +1.',
      label: 'COMBAT',
      total: 71,
      set: { stress: 8 },
    });
    expect(check(c, 'combat', faces(100, 72, 56), 'dis').line).toBe(
      'COMBAT [-] 55 VS 40, 71 DROPPED. CRITICAL FAILURE. STRESS +1. MAKE A PANIC CHECK.',
    );
  });
  it('Stress stops at 20, and the log says what to lower for the rest (p. 20.1)', () => {
    expect(check({ ...c, stress: 20 }, 'fear', faces(100, 72))).toMatchObject({
      line: 'FEAR SAVE 71 VS 45. FAILURE. STRESS UNCHANGED. STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY 1.',
      set: { stress: 20 },
    });
  });
});

describe('rest saves (p. 20.2)', () => {
  // The Marine's worst Save is Sanity at 20.
  it('a success lowers Stress by the ones digit, down to Minimum Stress', () => {
    expect(rest(c, faces(100, 15))).toEqual({
      line: 'REST SAVE (SANITY) 14 VS 20. SUCCESS. STRESS -4.',
      label: 'REST SAVE',
      total: 14,
      set: { stress: 3 },
    });
    expect(rest({ ...c, stress: 3 }, faces(100, 10)).set).toEqual({ stress: 2 });
  });
  it('a failure adds 1 Stress, and a Critical Failure calls for a Panic Check', () => {
    expect(rest(c, faces(100, 72))).toEqual({
      line: 'REST SAVE (SANITY) 71 VS 20. FAILURE. STRESS +1.',
      label: 'REST SAVE',
      total: 71,
      set: { stress: 8 },
    });
    expect(rest(c, faces(100, 56)).line).toBe('REST SAVE (SANITY) 55 VS 20. CRITICAL FAILURE. STRESS +1. MAKE A PANIC CHECK.');
  });
  it('takes Advantage, and of two successes keeps the one that relieves more Stress', () => {
    expect(rest(c, faces(100, 72, 15), 'adv').total).toBe(14);
    expect(rest(c, faces(100, 11, 10), 'adv')).toMatchObject({ total: 9, set: { stress: 2 } });
    expect(rest({ ...c, stress: 15 }, faces(100, 12, 20), 'adv').total).toBe(19); // the larger relief beats a Critical Success
    expect(rest({ ...c, stress: 15 }, faces(100, 2, 12), 'adv').total).toBe(11); // 01 and 11 relieve 1 each; the Critical wins the tie
    expect(rest({ ...c, saves: { ...c.saves, sanity: 14 } }, faces(100, 23, 57), 'adv').line).toBe(
      'REST SAVE (SANITY) [+] 56 VS 14, 22 DROPPED. FAILURE. STRESS +1.',
    ); // Knox rolls 22 and 56: "with Advantage it's just a normal fail" (p. 20)
    expect(rest({ ...c, stress: 3 }, faces(100, 20, 12), 'adv').total).toBe(11); // both bring Stress to Minimum Stress, so the Critical wins
  });
  it('logs the Stress change the sheet makes', () => {
    expect(rest({ ...c, stress: 3 }, faces(100, 10)).line).toBe('REST SAVE (SANITY) 09 VS 20. SUCCESS. STRESS -1.');
    expect(rest(c, faces(100, 11)).line).toBe('REST SAVE (SANITY) 10 VS 20. SUCCESS. STRESS UNCHANGED.');
    expect(rest({ ...c, stress: 20 }, faces(100, 72)).line).toBe(
      'REST SAVE (SANITY) 71 VS 20. FAILURE. STRESS UNCHANGED. STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY 1.',
    );
  });
});

describe('panic checks (p. 21)', () => {
  it('panics at or under current Stress, shakes the monitor and applies the Panic table row', () => {
    expect(panicCheck(c, faces(20, 3))).toEqual({
      line: 'PANIC CHECK 3 VS STRESS 7. PANIC. 03 JUMPY. GAIN 1 STRESS. ALL CLOSE CREWMEMBERS GAIN 2 STRESS. STRESS +1.',
      label: 'PANIC CHECK',
      total: 3,
      jolt: true,
      set: { stress: 8 },
    });
  });
  it('rolls the Stress a row reduces', () => {
    expect(panicCheck(c, dice([20, 1], [5, 3]))).toMatchObject({
      line: 'PANIC CHECK 1 VS STRESS 7. PANIC. 01 ADRENALINE RUSH. [+] ON ALL ROLLS FOR THE NEXT 2D10 MINUTES. REDUCE STRESS BY 1D5. STRESS -3.',
      set: { stress: 4 },
    });
    expect(panicCheck({ ...c, stress: 15, minStress: 8 }, dice([20, 15], [10, 9]))).toMatchObject({
      line: expect.stringMatching(/REDUCE STRESS BY 1D10\. STRESS -7\.$/) as string, // CATATONIC stops at Minimum Stress
      set: { stress: 8 },
    });
  });
  it('raises Minimum Stress, and Stress with it', () => {
    expect(panicCheck(c, faces(20, 4)).set).toEqual({ minStress: 3, stress: 7 });
    expect(panicCheck({ ...c, stress: 14 }, faces(20, 14)).set).toEqual({ minStress: 4, stress: 14 });
    expect(panicCheck({ ...c, stress: 2 }, faces(20, 2)).set).toEqual({ stress: 3 });
    expect(panicCheck({ ...c, stress: 14, minStress: 14 }, faces(20, 14)).line).toMatch(/INCREASE MINIMUM STRESS BY 2\. STRESS \+2\.$/);
    expect(panicCheck(c, faces(20, 4)).line).toMatch(/INCREASE MINIMUM STRESS BY 1\.$/);
  });
  it('says when 20 stops a Minimum Stress raise', () => {
    expect(panicCheck({ ...c, stress: 19, minStress: 19 }, faces(20, 14)).line).toMatch(
      /INCREASE MINIMUM STRESS BY 2\. MINIMUM STRESS \+1, TO 20\./,
    );
    expect(panicCheck({ ...c, stress: 20, minStress: 20 }, faces(20, 4))).toMatchObject({
      line: expect.stringMatching(/INCREASE MINIMUM STRESS BY 1\. MINIMUM STRESS ALREADY 20\.$/) as string,
    });
  });
  it('logs the Stress past 20 that a row would add', () => {
    expect(panicCheck({ ...c, stress: 20 }, faces(20, 2)).line).toBe(
      'PANIC CHECK 2 VS STRESS 20. PANIC. 02 NERVOUS. GAIN 1 STRESS. STRESS UNCHANGED. STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY 1.',
    );
  });
  it('adds a Condition to the sheet', () => {
    expect(panicCheck(c, faces(20, 5)).set).toEqual({
      conditions: 'Coward: You must make a Fear Save to engage in violence, otherwise you flee.',
    });
    expect(panicCheck({ ...c, conditions: 'Blind.' }, faces(20, 7)).set).toEqual({
      conditions: 'Blind.\nNightmares: Sleep is difficult, gain [-] on Rest Saves.',
    });
  });
  it('adds a Condition after the text as the player wrote it', () => {
    expect(panicCheck({ ...c, conditions: '  Blind\n\n' }, faces(20, 5)).set).toEqual({
      conditions: '  Blind\n\nCoward: You must make a Fear Save to engage in violence, otherwise you flee.',
    });
    expect(panicCheck({ ...c, conditions: 'Blind' }, faces(20, 5)).set).toEqual({
      conditions: 'Blind\nCoward: You must make a Fear Save to engage in violence, otherwise you flee.',
    });
  });
  it('keeps a Condition the sheet has already, and one that does not fit stays in the log', () => {
    const spiraling = 'Spiraling: Panic Checks are at [-].';
    expect(panicCheck({ ...c, stress: 20, conditions: spiraling }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Blind.\nSPIRALING: panic at [-]' }, faces(20, 17))).toMatchObject({
      line: expect.stringMatching(/ALREADY ON THE SHEET\.$/) as string,
    });
    expect(panicCheck({ ...c, stress: 20, conditions: 'spiraling - typed by hand' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: '- Spiraling, from the ship' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: '* spiraling' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Coward, Spiraling; Blind' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Spiralingly odd' }, faces(20, 17)).set).toBeDefined();
    expect(panicCheck({ ...c, conditions: 'Frightened of the dark (backstory)' }, faces(20, 6)).set).toBeDefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Spiraling (Panic Checks [-])' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, conditions: 'Coward.' }, faces(20, 5)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Spiraling [-]' }, faces(20, 17)).set).toBeUndefined();
    expect(panicCheck({ ...c, stress: 20, conditions: 'Not spiraling: yet' }, faces(20, 17)).set).toEqual({
      conditions: 'Not spiraling: yet\nSpiraling: Panic Checks are at [-].',
    });
    const full = { ...c, stress: 20, conditions: 'x'.repeat(MAX_PROSE - 10) };
    expect(panicCheck(full, faces(20, 17))).toMatchObject({ line: expect.stringMatching(/CONDITIONS FULL\. ADD IT BY HAND\.$/) as string });
    expect(panicCheck(full, faces(20, 17)).set).toBeUndefined();
  });
  it('logs a row with nothing to change on the sheet', () => {
    expect(panicCheck({ ...c, stress: 20 }, faces(20, 20))).toEqual({
      line: 'PANIC CHECK 20 VS STRESS 20. PANIC. 20 RETIRE. ROLL UP A NEW CHARACTER TO PLAY.',
      label: 'PANIC CHECK',
      total: 20,
      jolt: true,
    });
  });
  it('Advantage keeps the higher d20, Disadvantage the lower (p. 19.1)', () => {
    expect(panicCheck(c, faces(20, 3, 18), 'adv').line).toBe('PANIC CHECK [+] 18 VS STRESS 7, 3 DROPPED. YOU HOLD IT TOGETHER.');
    expect(panicCheck(c, faces(20, 18, 3), 'dis')).toMatchObject({ total: 3, jolt: true });
    // When both rolls panic, the lower row is the milder one.
    expect(panicCheck({ ...c, stress: 18 }, faces(20, 13, 3), 'adv').total).toBe(3);
    expect(panicCheck({ ...c, stress: 18 }, faces(20, 3, 13), 'dis').total).toBe(13);
  });
  it('holds over current Stress', () => {
    expect(panicCheck(c, faces(20, 18)).line).toBe('PANIC CHECK 18 VS STRESS 7. YOU HOLD IT TOGETHER.');
  });
});

describe('stress, health and wounds (pp. 20, 28-29)', () => {
  it('sets Stress inside Minimum Stress and 20', () => {
    expect(setStress(c, 25)).toEqual({
      line: 'STRESS SET TO 20. STRESS OVER 20: LOWER THE MOST RELEVANT STAT OR SAVE BY 5.',
      label: 'STRESS',
      total: 20,
      set: { stress: 20 },
      quiet: true,
    });
    expect(setStress(c, 20).line).toBe('STRESS SET TO 20.');
    expect(setStress(c, 0).set).toEqual({ stress: 2 });
  });
  it('sets Minimum Stress from 0 to 20 and lifts Stress with it', () => {
    expect(setMinStress(c, 9)).toEqual({
      line: 'MINIMUM STRESS SET TO 9.',
      label: 'MINIMUM STRESS',
      total: 9,
      set: { minStress: 9, stress: 9 },
      quiet: true,
    });
    expect(setMinStress(c, 3).set).toEqual({ minStress: 3, stress: 7 });
    expect(setMinStress(c, -4).set).toEqual({ minStress: 0, stress: 7 });
  });
  it('sets Health, and at zero gives a Wound and resets Health less the carryover', () => {
    expect(setHealth(c, 12)).toEqual({ line: 'HEALTH SET TO 12.', label: 'HEALTH', total: 12, set: { health: 12 }, quiet: true });
    expect(setHealth(c, -2)).toEqual({
      line: 'HEALTH AT ZERO. WOUND 1 OF 3. ROLL ON WOUND TABLE. HEALTH RESET.',
      label: 'HEALTH',
      total: 16,
      set: { health: 16, wounds: 1 },
    });
    expect(setHealth({ ...c, wounds: 2 }, 0).line).toBe('HEALTH AT ZERO. WOUND 3 OF 3. WARDEN MAKES A DEATH SAVE.');
  });
  it('takes a Wound up to Max Wounds', () => {
    expect(takeWound(c)).toEqual({ line: 'WOUND TAKEN. 1 OF 3. ROLL ON WOUND TABLE.', label: 'WOUND', total: 1, set: { wounds: 1 } });
    expect(takeWound({ ...c, wounds: 2 }).line).toBe('WOUND TAKEN. 3 OF 3. WARDEN MAKES A DEATH SAVE.');
    expect(takeWound({ ...c, wounds: 3 }).set).toEqual({ wounds: 3 });
  });
  it('sets Wounds inside 0 and Max Wounds', () => {
    expect(setWounds(c, 1)).toEqual({ line: 'WOUNDS SET TO 1 OF 3.', label: 'WOUND', total: 1, set: { wounds: 1 }, quiet: true });
    expect(setWounds(c, 9)).toEqual({
      line: 'WOUNDS SET TO 3 OF 3. WARDEN MAKES A DEATH SAVE.',
      label: 'WOUND',
      total: 3,
      set: { wounds: 3 },
    });
    expect(setWounds(c, -1).set).toEqual({ wounds: 0 });
  });
});

describe('damage (p. 2)', () => {
  it('rolls the weapon and shows each die', () => {
    expect(damage({ name: 'Pulse Rifle', dmg: '3d10', item: '' }, faces(10, 4, 9, 2))).toEqual({
      line: 'PULSE RIFLE DAMAGE 3D10: 4+9+2 = 15.',
      label: 'PULSE RIFLE DAMAGE',
      total: 15,
    });
    expect(damage({ name: 'Revolver', dmg: '1d10+1', item: '' }, faces(10, 6)).line).toBe('REVOLVER DAMAGE 1D10+1: 6+1 = 7.');
  });
  it('Advantage keeps the higher total, Disadvantage the lower (p. 19.1)', () => {
    const rifle = { name: 'Pulse Rifle', dmg: '3d10', item: '' };
    expect(damage(rifle, faces(10, 1, 1, 1, 4, 9, 2), 'adv')).toEqual({
      line: 'PULSE RIFLE DAMAGE [+] 3D10: 4+9+2 = 15, 3 DROPPED.',
      label: 'PULSE RIFLE DAMAGE',
      total: 15,
    });
    expect(damage(rifle, faces(10, 1, 1, 1, 4, 9, 2), 'dis').total).toBe(3);
  });
  it("adds a weapon's own Advantage, which a typed Disadvantage cancels (pp. 7, 19.1)", () => {
    const knife = { name: 'Combat Knife', dmg: '1d5', mode: 'adv' as const, item: '' };
    expect(damage(knife, faces(5, 2, 4)).line).toBe('COMBAT KNIFE DAMAGE [+] 1D5: 4 = 4, 2 DROPPED.');
    expect(damage(knife, faces(5, 2), 'dis').line).toBe('COMBAT KNIFE DAMAGE [+] [-] 1D5: 2 = 2.');
  });
});

describe('stimpaks (pp. 11, 33.3)', () => {
  it('heals 1d10 up to the maximum, lowers Stress by 1 and uses one', () => {
    expect(takeStimpak(c, faces(10, 3))).toEqual({
      line: 'STIMPAK. HEALTH +3. STRESS -1. ADVANTAGE ON ALL ROLLS FOR 1D10 MIN.',
      label: 'STIMPAK',
      total: 3,
      set: { health: 17, stress: 6, stimpaks: 1, doses: 1 },
    });
    expect(takeStimpak(c, faces(10, 9)).set?.health).toBe(18);
    expect(takeStimpak({ ...c, health: 20 }, faces(10, 3))).toMatchObject({
      line: expect.stringMatching(/^STIMPAK\. HEALTH \+0\./) as string,
      set: { health: 20 },
    }); // Health above a lowered maximum stays
    expect(takeStimpak({ ...c, stress: 2 }, faces(10, 9)).line).toBe(
      'STIMPAK. HEALTH +4. STRESS UNCHANGED. ADVANTAGE ON ALL ROLLS FOR 1D10 MIN.',
    ); // the line says what the sheet changes
  });
  it('past one dose, rolls for an overdose', () => {
    expect(takeStimpak({ ...c, doses: 2 }, faces(10, 3, 2)).line).toBe(
      'STIMPAK. HEALTH +3. STRESS -1. ADVANTAGE ON ALL ROLLS FOR 1D10 MIN. DOSE 3 IN 24 HRS. OVERDOSE ROLL 2 UNDER 3. WARDEN MAKES A DEATH SAVE.',
    );
    expect(takeStimpak({ ...c, doses: 1 }, faces(10, 3, 7)).line).toBe(
      'STIMPAK. HEALTH +3. STRESS -1. ADVANTAGE ON ALL ROLLS FOR 1D10 MIN. DOSE 2 IN 24 HRS. OVERDOSE ROLL 7. SAFE.',
    );
  });
});

describe('credits', () => {
  it('changes or sets the credits, and spending more than the character has changes nothing', () => {
    expect(runCommand({ do: 'credits', n: -200, relative: true }, c)).toEqual({
      line: 'CREDITS -200. 300CR.',
      label: 'CREDITS',
      total: 300,
      set: { credits: 300 },
      quiet: true,
    });
    expect(runCommand({ do: 'credits', n: 1500, relative: false }, c)?.line).toBe('CREDITS +1000. 1500CR.');
    expect(runCommand({ do: 'credits', n: 500, relative: false }, c)?.line).toBe('CREDITS UNCHANGED. 500CR.');
    expect(runCommand({ do: 'credits', n: 0, relative: false }, { ...c, credits: -1 })?.set).toEqual({ credits: 0 }); // an unrolled -1 becomes 0
    expect(runCommand({ do: 'credits', n: -600, relative: true }, c)).toEqual({
      line: 'ONLY 500CR. CREDITS UNCHANGED.',
      label: 'CREDITS',
      total: 500,
      error: true,
    });
    expect(runCommand({ do: 'credits', n: 9_999_999, relative: true }, c)).toMatchObject({
      line: 'CREDITS +9999499. 9999999CR. CREDITS STOP AT 9999999CR.',
      set: { credits: 9_999_999 },
    }); // capped at the model's maximum, and the line says so
  });
});

describe('runCommand', () => {
  it('runs a command with the same functions the buttons use', () => {
    expect(runCommand({ do: 'roll', key: 'fear', mode: 'normal' }, c, faces(100, 72))).toEqual(check(c, 'fear', faces(100, 72)));
    expect(runCommand({ do: 'rest', mode: 'adv' }, c, faces(100, 72, 15))).toEqual(rest(c, faces(100, 72, 15), 'adv'));
    expect(runCommand({ do: 'panic', mode: 'normal' }, c, faces(20, 3))).toEqual(panicCheck(c, faces(20, 3)));
    expect(runCommand({ do: 'stress', n: 2, relative: true }, c, Math.random)).toEqual(setStress(c, 9));
    expect(runCommand({ do: 'stress', n: 9, relative: false }, c, Math.random)).toEqual(setStress(c, 9));
    expect(runCommand({ do: 'hp', n: -3, relative: true }, c, Math.random)).toEqual(setHealth(c, 11));
    expect(runCommand({ do: 'hp', n: 3, relative: false }, c, Math.random)).toEqual(setHealth(c, 3));
    expect(runCommand({ do: 'min', n: 1, relative: true }, c, Math.random)).toEqual(setMinStress(c, 3));
    expect(runCommand({ do: 'min', n: 4, relative: false }, c, Math.random)).toEqual(setMinStress(c, 4));
    expect(runCommand({ do: 'add', what: 'Rope' }, c, Math.random)).toEqual(addItem(c, 'Rope'));
    expect(runCommand({ do: 'drop', what: 'Rope' }, c, Math.random)).toEqual(dropItem(c, 'Rope'));
    expect(runCommand({ do: 'injury', type: 'blunt' }, c, faces(10, 4))).toEqual(rollInjury(c, 'blunt', faces(10, 4)));
    expect(runCommand({ do: 'heal', what: 'rib' }, c, Math.random)).toEqual(healInjury(c, 'rib'));
    expect(runCommand({ do: 'wound', n: 1 }, c, Math.random)).toEqual(setWounds(c, 1));
    const rifle = { name: 'Pulse Rifle', dmg: '3d10', item: '' };
    expect(runCommand({ do: 'damage', weapon: rifle, mode: 'normal' }, c, faces(10, 1, 1, 1))).toEqual(damage(rifle, faces(10, 1, 1, 1)));
  });
});

describe('the free dice roller', () => {
  it('rolls dice notation and logs the working', () => {
    expect(rollDice('1d20', faces(20, 14))).toEqual({ line: 'ROLL 1D20: 14.', label: 'DICE', total: 14 });
    expect(rollDice('2d6 + 3', faces(6, 2, 5))).toEqual({ line: 'ROLL 2D6+3: 2, 5 + 3 = 10.', label: 'DICE', total: 10 });
  });
  it('keeps the highest die, the notation the Advantage hint names', () => expect(rollDice('2d20kh1', faces(20, 3, 15)).total).toBe(15));
  it('gives an error line, kept off the crew log, for notation that cannot roll', () => {
    expect(rollDice('1d')).toMatchObject({ error: true, label: 'DICE', total: 0 });
    expect(rollDice('10/(1d6-1)', faces(6, 1))).toEqual({
      line: "CAN'T DIVIDE BY ZERO. TRY ROLL 1D20.",
      label: 'DICE',
      total: 0,
      error: true,
    });
  });
  it('refuses a total the crew log cannot hold', () => {
    expect(rollDice('999999*999999')).toEqual({ line: 'THAT TOTAL IS TOO LARGE FOR THE LOG.', label: 'DICE', total: 0, error: true });
    expect(rollDice('1-9999999-1')).toMatchObject({ error: true });
    expect(rollDice('999999*10')).toMatchObject({ total: 9999990 });
  });
  it('keeps a long working out of the crew log', () => {
    const o = rollDice('100d6', () => 0.5);
    expect(o.line).toBe('ROLL 100D6: 400.');
    expect(rollDice('1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6+1d6', () => 0.5).line.length).toBeLessThan(120);
  });
  it('is a command that runs the same roll', () => {
    expect(runCommand({ do: 'dice', expr: '1d20' }, c, faces(20, 3))).toEqual(rollDice('1d20', faces(20, 3)));
  });
});

describe('adding and losing equipment', () => {
  it('adds an item to the kit', () => {
    expect(addItem(c, 'Flare Gun')).toEqual({
      line: 'ADDED FLARE GUN.',
      label: 'KIT',
      total: 4,
      set: { gear: [...c.gear, 'Flare Gun'] },
      quiet: true,
    });
  });
  it('adds Stimpaks to the count, one by default, up to 99', () => {
    expect(addItem(c, 'stimpak').set).toEqual({ stimpaks: 3 });
    expect(addItem(c, 'Stimpaks 5').set).toEqual({ stimpaks: 7 });
    expect(addItem(c, 'stimpak 200').set).toEqual({ stimpaks: 99 });
  });
  it('refuses an item when the kit is full', () => {
    const full = { ...c, gear: Array.from({ length: 30 }, (_, i) => `Item ${i}`) };
    expect(addItem(full, 'Rope')).toEqual({ line: 'KIT FULL. DROP SOMETHING FIRST.', label: 'KIT', total: 30, error: true });
  });
  it('refuses an item longer than a line, which the saved sheet would reject', () => {
    const out = addItem(c, 'x'.repeat(101));
    expect(out.set).toBeUndefined();
    expect(out.line).toBe('ITEM TOO LONG.');
    expect(addItem(c, 'x'.repeat(100)).set).toBeDefined();
  });
  it('loses the first item that matches, in any case', () => {
    expect(dropItem(c, 'goggles').set).toEqual({ gear: ['Standard Battle Dress (AP 3)', 'Pulse Rifle'] });
    expect(dropItem(c, 'goggles').line).toBe('DROPPED INFRARED GOGGLES.');
  });
  it('loses Stimpaks from the count, not under zero', () => {
    expect(dropItem(c, 'stimpak').set).toEqual({ stimpaks: 1 });
    expect(dropItem(c, 'stimpak 5').set).toEqual({ stimpaks: 0 });
    expect(dropItem({ ...c, stimpaks: 0 }, 'stimpak')).toEqual({ line: 'NO STIMPAKS TO DROP.', label: 'KIT', total: 0, error: true });
  });
  it('says when nothing matches', () => {
    expect(dropItem(c, 'rope')).toEqual({ line: 'NOTHING IN YOUR KIT MATCHES ROPE.', label: 'KIT', total: 3, error: true });
  });
});

describe('the Wound table as a roll (p. 29)', () => {
  it('rolls a d10 on the type and records the injury on the sheet', () => {
    const o = rollInjury(c, 'blunt', faces(10, 4));
    expect(o.line).toBe('BLUNT FORCE 03: CONCUSSION. [-] ON MENTAL TASKS. MINOR INJURY.');
    expect(o.label).toBe('WOUND TABLE');
    expect(o.set).toEqual({ injuries: ['Blunt: Concussion. [-] on mental tasks.'] });
  });
  it('raises Minimum Stress, and Stress with it, for an awesome scar', () => {
    const o = rollInjury({ ...c, minStress: 2, stress: 2 }, 'fire', faces(10, 2));
    expect(o.set).toEqual({ injuries: ['Fire: Awesome scar. +1 Minimum Stress.'], minStress: 3, stress: 3 });
  });
  it('says when the injury log is full', () => {
    const full = { ...c, injuries: Array.from({ length: 20 }, (_, i) => `Blunt: ${i}`) };
    expect(rollInjury(full, 'gore', faces(10, 1)).set).toBeUndefined();
  });
  it('heals the first injury that matches', () => {
    const hurt = { ...c, injuries: ['Blunt: Broken rib.', 'Fire: Singed.'] };
    expect(healInjury(hurt, 'singed').set).toEqual({ injuries: ['Blunt: Broken rib.'] });
    const scarred = { ...c, injuries: ['Fire: Awesome scar. +1 Minimum Stress.'] };
    expect(healInjury(scarred, 'scar').line).toBe('HEALED FIRE: AWESOME SCAR. +1 MINIMUM STRESS. MINIMUM STRESS STAYS. USE MIN -1.');
    expect(healInjury(hurt, 'nope').set).toBeUndefined();
  });
});

// Ship checks follow the Shipbreaker's Toolkit (SBT) page their rule comes from.
describe('ship checks (SBT pp. 6, 35)', () => {
  const ship: Ship = { ...newShip(), thrusters: 25, battleBase: 20, systems: 20, weapons: ['Laser Cannon'], mdmgBase: '1d5' };
  it('succeeds under the Stat, and Battle counts the weapons (p. 29)', () => {
    expect(shipCheck(ship, 'systems', faces(100, 6))).toEqual({ line: 'SYSTEMS 05 VS 20. SUCCESS.', label: 'SYSTEMS', total: 5 });
  });
  it('a failure gives everyone aboard 1 Stress, a Critical Failure a Panic Check too (p. 6)', () => {
    expect(shipCheck(ship, 'thrusters', faces(100, 72)).line).toBe('THRUSTERS 71 VS 25. FAILURE. EVERYONE ABOARD GAINS 1 STRESS.');
    expect(shipCheck(ship, 'thrusters', faces(100, 56)).line).toBe(
      'THRUSTERS 55 VS 25. CRITICAL FAILURE. EVERYONE ABOARD GAINS 1 STRESS AND MAKES A PANIC CHECK.',
    );
  });
  it('takes Advantage like a character (p. 7)', () => {
    expect(shipCheck(ship, 'systems', faces(100, 72, 6), 'adv').line).toBe('SYSTEMS [+] 05 VS 20, 71 DROPPED. SUCCESS.');
  });
  it('a Battle success rolls the Megadamage dealt, and a Critical Success doubles it (p. 35)', () => {
    expect(shipCheck(ship, 'battle', dice([100, 6], [5, 3])).line).toBe('BATTLE 05 VS 21. SUCCESS. DEALS 3 MDMG (1D5).');
    expect(shipCheck(ship, 'battle', dice([100, 12], [5, 3])).line).toBe('BATTLE 11 VS 21. CRITICAL SUCCESS. DEALS 6 MDMG (1D5 X2).');
  });
  it('a Battle failure costs the ship 1 MDMG, a Critical Failure 2 (p. 35)', () => {
    expect(shipCheck(ship, 'battle', faces(100, 72)).line).toBe(
      'BATTLE 71 VS 21. FAILURE. EVERYONE ABOARD GAINS 1 STRESS. THIS SHIP TAKES 1 MDMG.',
    );
    expect(shipCheck(ship, 'battle', faces(100, 56)).line).toBe(
      'BATTLE 55 VS 21. CRITICAL FAILURE. EVERYONE ABOARD GAINS 1 STRESS AND MAKES A PANIC CHECK. THIS SHIP TAKES 2 MDMG.',
    );
  });
  it('a Battle success with a Laser Defense System alone deals no MDMG (p. 29)', () => {
    expect(shipCheck({ ...ship, weapons: ['Laser Defense System'] }, 'battle', faces(100, 6)).line).toBe(
      'BATTLE 05 VS 21. SUCCESS. DEALS NO MDMG.',
    );
  });
  it('Battle fails at once with no weapons or with Weapons offline (pp. 35)', () => {
    expect(shipCheck({ ...ship, weapons: [] }, 'battle', faces(100, 6)).line).toBe(
      'BATTLE: NO WEAPONS. AUTOMATIC FAILURE. EVERYONE ABOARD GAINS 1 STRESS. THIS SHIP TAKES 1 MDMG.',
    );
    expect(shipCheck({ ...ship, megadamage: 2 }, 'battle', faces(100, 6)).line).toBe(
      'BATTLE: WEAPONS OFFLINE. AUTOMATIC FAILURE. EVERYONE ABOARD GAINS 1 STRESS. THIS SHIP TAKES 1 MDMG.',
    );
  });
  it('refuses a Thrusters Check with Navigation offline (p. 35)', () => {
    expect(shipCheck({ ...ship, megadamage: 3 }, 'thrusters', faces(100, 6))).toEqual({
      line: 'NAVIGATION OFFLINE: NO THRUSTERS CHECK.',
      label: 'THRUSTERS',
      total: 0,
      error: true,
    });
  });
});

describe('a hit on the ship (SBT p. 35)', () => {
  const ship: Ship = { ...newShip(), hull: 2, hullMax: 2, crewMax: 12 };
  it('Hull ignores a smaller hit', () => {
    expect(hitShip(ship, 1)).toEqual({ line: 'HIT FOR 1 MDMG. HULL HOLDS.', label: 'MDMG', total: 1, set: { hull: 2, megadamage: 0 } });
  });
  it('a hit at least as large breaks the Hull, and the rest is Megadamage with its effect', () => {
    expect(hitShip(ship, 2).line).toBe('HIT FOR 2 MDMG. HULL BREAKS.');
    expect(hitShip(ship, 3)).toEqual({
      line: 'HIT FOR 3 MDMG. HULL BREAKS. MEGADAMAGE 01: EMERGENCY FUEL LEAK',
      label: 'MDMG',
      total: 3,
      set: { hull: 0, megadamage: 1 },
    });
    expect(hitShip({ ...ship, hull: 0, megadamage: 8, oxygen: 20 }, 4).line).toBe('HIT FOR 4 MDMG. MEGADAMAGE 09: ABANDON SHIP!');
  });
  it('rolls the O2 left, 1d10 x crew capacity, once life support goes offline at 06', () => {
    const hurt = { ...ship, hull: 0, megadamage: 4 };
    expect(hitShip(hurt, 3, faces(10, 7))).toEqual({
      line: 'HIT FOR 3 MDMG. MEGADAMAGE 07: RADIATION LEAK. LIFE SUPPORT OFFLINE: O2 7 X 12 CREW = 84.',
      label: 'MDMG',
      total: 3,
      set: { hull: 0, megadamage: 7, oxygen: 84 },
    });
    expect(hitShip({ ...hurt, megadamage: 6, oxygen: 50 }, 1).set).toEqual({ hull: 0, megadamage: 7 });
  });
});

describe('ship commands (SBT pp. 6, 35)', () => {
  const ship: Ship = { ...newShip(), systems: 20, hull: 1, hullMax: 2, fuel: 6, fuelMax: 12, crew: 4, crewMax: 12, cargo: ['Ore'] };
  it('rolls a ship check with an edge, and dice', () => {
    expect(runShipCommand({ do: 'roll', key: 'systems', mode: 'adv' }, ship, faces(100, 72, 6))?.line).toBe(
      'SYSTEMS [+] 05 VS 20, 71 DROPPED. SUCCESS.',
    );
    expect(runShipCommand({ do: 'dice', expr: '1d10' }, ship, faces(10, 4))?.line).toBe('ROLL 1D10: 4.');
  });
  it('takes a hit', () => {
    expect(runShipCommand({ do: 'hit', n: 3 }, ship)?.set).toEqual({ hull: 0, megadamage: 2 });
  });
  it('sets Megadamage with its effect, and Hull, crew and O2 within their ranges', () => {
    expect(runShipCommand({ do: 'mdmg', n: 3, relative: false }, ship)).toEqual({
      line: 'MEGADAMAGE SET TO 03: NAVIGATION OFFLINE.',
      label: 'MDMG',
      total: 3,
      set: { megadamage: 3 },
      quiet: true,
    });
    expect(runShipCommand({ do: 'mdmg', n: -1, relative: true }, ship)?.line).toBe('MEGADAMAGE SET TO 00: ALL SYSTEMS NORMAL.');
    expect(runShipCommand({ do: 'hull', n: 5, relative: true }, ship)?.set).toEqual({ hull: 2 });
    expect(runShipCommand({ do: 'crew', n: -1, relative: true }, ship)?.line).toBe('CREW 3 OF 12.');
  });
  it('rolls the O2 left when a set Megadamage reaches 06, as a hit does, and logs that roll', () => {
    expect(runShipCommand({ do: 'mdmg', n: 6, relative: false }, ship, faces(10, 7))).toEqual({
      line: 'MEGADAMAGE SET TO 06: LIFE SUPPORT SYSTEMS OFFLINE. LIFE SUPPORT OFFLINE: O2 7 X 12 CREW = 84.',
      label: 'MDMG',
      total: 6,
      set: { megadamage: 6, oxygen: 84 },
    });
    expect(runShipCommand({ do: 'mdmg', n: 7, relative: false }, { ...ship, oxygen: 50 })?.set).toEqual({ megadamage: 7 });
  });
  it('spends 1 more fuel with an Emergency fuel leak (p. 35)', () => {
    expect(runShipCommand({ do: 'fuel', n: -1, relative: true }, ship)?.line).toBe('FUEL 5 OF 12.');
    expect(runShipCommand({ do: 'fuel', n: -1, relative: true }, { ...ship, megadamage: 1 })).toMatchObject({
      line: 'FUEL 4 OF 12. EMERGENCY FUEL LEAK: 1 MORE SPENT.',
      set: { fuel: 4 },
    });
    expect(runShipCommand({ do: 'fuel', n: 20, relative: false }, ship)?.set).toEqual({ fuel: 12 });
  });
  it('tracks O2 only once life support is offline', () => {
    expect(runShipCommand({ do: 'o2', n: -5, relative: true }, ship)).toMatchObject({
      error: true,
      line: 'LIFE SUPPORT IS ONLINE: NO O2 TO TRACK.',
    });
    expect(runShipCommand({ do: 'o2', n: -5, relative: true }, { ...ship, oxygen: 40 })?.set).toEqual({ oxygen: 35 });
  });
  it('adds and drops cargo', () => {
    expect(runShipCommand({ do: 'add', what: 'Crates' }, ship)?.set).toEqual({ cargo: ['Ore', 'Crates'] });
    expect(runShipCommand({ do: 'drop', what: 'ore' }, ship)).toMatchObject({ line: 'DROPPED ORE FROM CARGO.', set: { cargo: [] } });
    expect(runShipCommand({ do: 'drop', what: 'gold' }, ship)?.line).toBe('NOTHING IN THE CARGO MATCHES GOLD.');
  });
});

describe('a typed command that changes nothing', () => {
  const full = { ...newCharacter(), gear: Array(99).fill('Rope') };
  const hold: Ship = { ...newShip(), cargo: Array(99).fill('Ore') };
  const long = 'x'.repeat(999);
  it.each([
    ['add to a full kit', () => addItem(full, 'Rope')],
    ['add too long an item', () => addItem(newCharacter(), long)],
    ['drop an item not held', () => runCommand({ do: 'drop', what: 'sword' }, newCharacter())!],
    ['drop a Stimpak with none', () => runCommand({ do: 'drop', what: 'stimpak' }, newCharacter())!],
    ['heal an injury not held', () => healInjury(newCharacter(), 'leg')],
    ['add to a full cargo hold', () => runShipCommand({ do: 'add', what: 'Ore' }, hold)!],
    ['add too long a cargo line', () => runShipCommand({ do: 'add', what: long }, newShip())!],
    ['drop cargo not held', () => runShipCommand({ do: 'drop', what: 'gold' }, newShip())!],
  ])('stays off the crew log: %s', (_, run) => expect(run()).toMatchObject({ error: true }));
});

describe('a typed number that changes nothing', () => {
  const n = newCharacter();
  it.each([
    ['wounds under zero', { do: 'wound', n: -1 } as const, n],
    ['Stimpaks over the most', { do: 'add', what: 'stimpak' } as const, { ...n, stimpaks: 99 }],
    ['the same Stress', { do: 'stress', n: 0, relative: true } as const, n],
    ['the same Minimum Stress', { do: 'min', n: 0, relative: true } as const, n],
    ['the same Health', { do: 'hp', n: 0, relative: true } as const, { ...n, health: 5, healthMax: 10 }],
    ['the same credits', { do: 'credits', n: 0, relative: true } as const, n],
  ])('stays off the crew log: %s', (_, cmd, c) => expect(runCommand(cmd, c)).toMatchObject({ error: true }));

  // p. 20: Stress over 20 lowers a stat or save instead, so the table must see it.
  it('keeps Stress over 20 on the crew log', () => expect(setStress({ ...n, stress: 20 }, 21).error).toBeUndefined());
});

describe('a typed ship number that changes nothing', () => {
  const s: Ship = { ...newShip(), hull: 2, hullMax: 2, fuel: 6, fuelMax: 6, crew: 4, crewMax: 4, oxygen: 10 };
  it.each([
    { do: 'hull', n: 1, relative: true },
    { do: 'fuel', n: 1, relative: true },
    { do: 'crew', n: 1, relative: true },
    { do: 'o2', n: 0, relative: true },
    { do: 'mdmg', n: 0, relative: true },
  ] as const)('stays off the crew log: $do', (cmd) => expect(runShipCommand(cmd, s)).toMatchObject({ error: true }));

  it('includes dropping no Stimpaks', () => expect(dropItem({ ...newCharacter(), stimpaks: 1 }, 'stimpak 0').error).toBe(true));
});
