import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '@/model/character';
import { loadoutItems } from '@/rules';
import { parseCommand, parseShipCommand } from './command';

// A Marine with loadout row 3: Standard Battle Dress, a Pulse Rifle and Infrared Goggles (PSG p. 7).
const marine: Character = { ...newCharacter(), className: 'marine', loadout: 3 };
const c: Character = { ...marine, gear: [...loadoutItems(marine)] };

describe('parseCommand', () => {
  it('reads a check on a Stat or Save, whole or shortened, in any case', () => {
    expect(parseCommand('ROLL FEAR', c)).toEqual({ do: 'roll', key: 'fear', mode: 'normal' });
    expect(parseCommand('roll str', c)).toEqual({ do: 'roll', key: 'strength', mode: 'normal' });
    expect(parseCommand('  r   co ', c)).toEqual({ do: 'roll', key: 'combat', mode: 'normal' });
    expect(parseCommand('ROLL SA', c)).toEqual({ do: 'roll', key: 'sanity', mode: 'normal' });
  });
  it('reads PANIC, CLEAR and HELP, shortened too', () => {
    expect(parseCommand('PANIC', c)).toEqual({ do: 'panic', mode: 'normal' });
    expect(parseCommand('pan', c)).toEqual({ do: 'panic', mode: 'normal' });
    expect(parseCommand('CLEAR', c)).toEqual({ do: 'clear' });
    expect(parseCommand('he', c)).toEqual({ do: 'help' });
  });
  it('reads signed and plain numbers for STRESS and HP', () => {
    expect(parseCommand('STRESS +1', c)).toEqual({ do: 'stress', n: 1, relative: true });
    expect(parseCommand('STRESS -2', c)).toEqual({ do: 'stress', n: -2, relative: true });
    expect(parseCommand('STRESS 9', c)).toEqual({ do: 'stress', n: 9, relative: false });
    expect(parseCommand('HP -3', c)).toEqual({ do: 'hp', n: -3, relative: true });
    expect(parseCommand('h 12', c)).toEqual({ do: 'hp', n: 12, relative: false });
    expect(parseCommand('CREDITS -250', c)).toEqual({ do: 'credits', n: -250, relative: true });
    expect(parseCommand('cr 15000', c)).toEqual({ do: 'credits', n: 15000, relative: false }); // credits run past 4 digits
    expect(parseCommand('c', c)).toEqual({ do: 'clear' }); // C stays CLEAR
  });
  it('reads signed and plain numbers for MIN', () => {
    expect(parseCommand('MIN +1', c)).toEqual({ do: 'min', n: 1, relative: true });
    expect(parseCommand('m 3', c)).toEqual({ do: 'min', n: 3, relative: false });
    expect(parseCommand('min', c)).toEqual({ error: 'MIN NEEDS A NUMBER. TRY MIN +1.' });
  });
  it('reads any dice notation after ROLL, spaces and all', () => {
    expect(parseCommand('ROLL 1d20', c)).toEqual({ do: 'dice', expr: '1d20' });
    expect(parseCommand('r 2d6 + 3', c)).toEqual({ do: 'dice', expr: '2d6 + 3' });
    expect(parseCommand('roll d%', c)).toEqual({ do: 'dice', expr: 'd%' });
    expect(parseCommand('roll 4d6kh3', c)).toEqual({ do: 'dice', expr: '4d6kh3' });
    expect(parseCommand('roll 1d', c)).toEqual({ do: 'dice', expr: '1d' }); // a bad roll is an error line when it runs
    expect(parseCommand('ROLL LUCK', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' });
    expect(parseCommand('ROLL 7', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' }); // no dice, nothing to log
    expect(parseCommand('ROLL HLD', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' });
  });
  it('reads ADD and DROP with the item as typed', () => {
    expect(parseCommand('ADD Flare Gun', c)).toEqual({ do: 'add', what: 'Flare Gun' });
    expect(parseCommand('drop goggles', c)).toEqual({ do: 'drop', what: 'goggles' });
    expect(parseCommand('dr stimpak 2', c)).toEqual({ do: 'drop', what: 'stimpak 2' });
    expect(parseCommand('add', c)).toEqual({ error: 'ADD WHAT? TRY ADD ROPE.' });
    expect(parseCommand('drop', c)).toEqual({ error: 'DROP WHAT? TRY DROP GOGGLES.' });
  });
  it('reads INJURY with a Wound type, shortened too, or HEAL with the injury', () => {
    expect(parseCommand('INJURY BLUNT', c)).toEqual({ do: 'injury', type: 'blunt' });
    expect(parseCommand('inj ble', c)).toEqual({ do: 'injury', type: 'bleeding' });
    expect(parseCommand('injury explosives', c)).toEqual({ do: 'injury', type: 'fire' });
    expect(parseCommand('injury massive', c)).toEqual({ do: 'injury', type: 'gore' });
    expect(parseCommand('injury heal Broken Rib', c)).toEqual({ do: 'heal', what: 'Broken Rib' });
    expect(parseCommand('injury', c)).toEqual({ error: 'INJURY WHAT? BLUNT, BLEEDING, GUNSHOT, FIRE OR GORE. HEAL <INJURY> REMOVES ONE.' });
    expect(parseCommand('injury heal', c)).toEqual({ error: 'HEAL WHICH INJURY? TRY INJURY HEAL RIB.' });
  });
  it('reads WOUND +1 and WOUND -1', () => {
    expect(parseCommand('WOUND +1', c)).toEqual({ do: 'wound', n: 1 });
    expect(parseCommand('w -1', c)).toEqual({ do: 'wound', n: -1 });
  });
  it('reads DAMAGE or DMG with a word of a weapon in the kit', () => {
    const rifle = { do: 'damage', weapon: { name: 'Pulse Rifle', dmg: '3d10', item: 'Pulse Rifle (3 mags)' }, mode: 'normal' };
    expect(parseCommand('DAMAGE RIFLE', c)).toEqual(rifle);
    expect(parseCommand('dmg pul', c)).toEqual(rifle);
  });
  it('reads Advantage [+] and Disadvantage [-] at the end of a check, a Panic Check or Damage (PSG p. 19.1)', () => {
    expect(parseCommand('roll str +', c)).toEqual({ do: 'roll', key: 'strength', mode: 'adv' });
    expect(parseCommand('ROLL BODY [-]', c)).toEqual({ do: 'roll', key: 'body', mode: 'dis' });
    expect(parseCommand('PANIC -', c)).toEqual({ do: 'panic', mode: 'dis' });
    expect(parseCommand('panic [+]', c)).toEqual({ do: 'panic', mode: 'adv' });
    expect(parseCommand('DAMAGE RIFLE +', c)).toMatchObject({ do: 'damage', mode: 'adv' });
    const forDice = (die: string, keep: string) => ({
      error: `ADVANTAGE IS FOR CHECKS, PANIC, REST AND DAMAGE. FOR DICE, KEEP THE ${die} DIE: ROLL 2D20${keep}1 FOR A D20.`,
    });
    expect(parseCommand('ROLL 1D100 +', c)).toEqual(forDice('HIGHEST', 'KH'));
    expect(parseCommand('roll 2d6 [-]', c)).toEqual(forDice('LOWEST', 'KL'));
    expect(parseCommand('roll feer +', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' });
    const typo = { error: 'END WITH + OR - FOR ADVANTAGE OR DISADVANTAGE.' };
    expect(parseCommand('roll str +10', c)).toEqual({
      error: 'ROLL TAKES NO BONUS OR PENALTY. ROLL 1D100-1 AND COMPARE IT WITH THE TARGET PLUS THE BONUS.',
    });
    expect(parseCommand('roll combat 15', c)).toEqual({
      error: 'ROLL TAKES NO BONUS OR PENALTY. ROLL 1D100-1 AND COMPARE IT WITH THE TARGET PLUS THE BONUS.',
    });
    expect(parseCommand('roll fear ++', c)).toEqual(typo);
    expect(parseCommand('roll str -10', c)).toEqual({
      error: 'ROLL TAKES NO BONUS OR PENALTY. ROLL 1D100-1 AND COMPARE IT WITH THE TARGET PLUS THE BONUS.',
    });
    expect(parseCommand('ROLL FEAR SAVE -', c)).toEqual({ do: 'roll', key: 'fear', mode: 'dis' });
    expect(parseCommand('roll strength check', c)).toEqual({ do: 'roll', key: 'strength', mode: 'normal' });
    const words = { error: 'ROLL TAKES A STAT OR SAVE, THEN + OR -.' };
    expect(parseCommand('roll strength 2d6 +', c)).toEqual(words);
    expect(parseCommand('roll strength hard', c)).toEqual(words);
    expect(parseCommand('roll strength save +', c)).toEqual(words);
    expect(parseCommand('roll fear check', c)).toEqual(words);
    expect(parseCommand('DAMAGE RIFLE ++', c)).toEqual(typo);
    expect(parseCommand('damage pulse rifle', c)).toMatchObject({ do: 'damage', mode: 'normal' });
    expect(parseCommand('damage pulse rifle +', c)).toMatchObject({ do: 'damage', mode: 'adv' });
    expect(parseCommand('damage rifle extra +', c)).toEqual({ error: 'DAMAGE WHICH? TRY DAMAGE RIFLE.' });
  });
  it('reads REST, with Advantage or Disadvantage', () => {
    expect(parseCommand('REST', c)).toEqual({ do: 'rest', mode: 'normal' });
    expect(parseCommand('re +', c)).toEqual({ do: 'rest', mode: 'adv' });
    expect(parseCommand('rest safe -', c)).toEqual({ error: 'REST TAKES ONLY + OR -.' });
    expect(parseCommand('panic +1', c)).toEqual({ error: 'PANIC TAKES ONLY + OR -.' });
  });
  it('ignores an empty line', () => expect(parseCommand('   ', c)).toBeNull());
  it('gives the error line for each bad command', () => {
    expect(parseCommand('ROLL', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' });
    expect(parseCommand('ROLL LUCK', c)).toEqual({ error: 'ROLL WHAT? TRY ROLL STRENGTH OR ROLL 1D20.' });
    expect(parseCommand('DAMAGE KNIFE', c)).toEqual({ error: 'DAMAGE WHICH? TRY DAMAGE RIFLE.' });
    expect(parseCommand('DAMAGE', { ...c, gear: [] })).toEqual({ error: 'NO WEAPON IN YOUR KIT.' });
    expect(parseCommand('STRESS', c)).toEqual({ error: 'STRESS NEEDS A NUMBER. TRY STRESS +1.' });
    expect(parseCommand('CREDITS', c)).toEqual({ error: 'CREDITS NEEDS A NUMBER. TRY CREDITS -100.' });
    expect(parseCommand('STRESS up', c)).toEqual({ error: 'STRESS NEEDS A NUMBER. TRY STRESS +1.' });
    expect(parseCommand('HP x', c)).toEqual({ error: 'HP NEEDS A NUMBER. TRY HP -3.' });
    expect(parseCommand('WOUND 2', c)).toEqual({ error: 'WOUND NEEDS +1 OR -1.' });
    expect(parseCommand('xyzzy now', c)).toEqual({ error: 'UNKNOWN COMMAND: XYZZY. TYPE HELP.' });
  });
});

describe('parseShipCommand', () => {
  it('rolls a ship stat with an edge, or dice', () => {
    expect(parseShipCommand('roll sys')).toEqual({ do: 'roll', key: 'systems', mode: 'normal' });
    expect(parseShipCommand('ROLL BATTLE +')).toEqual({ do: 'roll', key: 'battle', mode: 'adv' });
    expect(parseShipCommand('roll thrusters -')).toEqual({ do: 'roll', key: 'thrusters', mode: 'dis' });
    expect(parseShipCommand('roll 1d10')).toEqual({ do: 'dice', expr: '1d10' });
    expect(parseShipCommand('roll luck')).toEqual({ error: 'ROLL WHAT? TRY ROLL SYSTEMS OR ROLL 1D20.' });
    expect(parseShipCommand('roll battle +1')).toEqual({
      error: 'ROLL TAKES NO BONUS OR PENALTY. ROLL 1D100-1 AND COMPARE IT WITH THE TARGET PLUS THE BONUS.',
    });
  });
  it('takes a hit of MDMG', () => {
    expect(parseShipCommand('hit 3')).toEqual({ do: 'hit', n: 3 });
    expect(parseShipCommand('hit')).toEqual({ error: 'HIT NEEDS THE MDMG TAKEN. TRY HIT 3.' });
    expect(parseShipCommand('hit -2')).toEqual({ error: 'HIT NEEDS THE MDMG TAKEN. TRY HIT 3.' });
  });
  it('changes or sets Megadamage, Hull, fuel, crew and O2', () => {
    expect(parseShipCommand('mdmg +1')).toEqual({ do: 'mdmg', n: 1, relative: true });
    expect(parseShipCommand('hull 2')).toEqual({ do: 'hull', n: 2, relative: false });
    expect(parseShipCommand('fuel -1')).toEqual({ do: 'fuel', n: -1, relative: true });
    expect(parseShipCommand('crew +4')).toEqual({ do: 'crew', n: 4, relative: true });
    expect(parseShipCommand('o2 -10')).toEqual({ do: 'o2', n: -10, relative: true });
    expect(parseShipCommand('fuel')).toEqual({ error: 'FUEL NEEDS A NUMBER. TRY FUEL -1.' });
  });
  it('adds and drops cargo, clears and helps', () => {
    expect(parseShipCommand('add 40 crates of ore')).toEqual({ do: 'add', what: '40 crates of ore' });
    expect(parseShipCommand('drop ore')).toEqual({ do: 'drop', what: 'ore' });
    expect(parseShipCommand('add')).toEqual({ error: 'ADD WHAT? TRY ADD 40 CRATES OF ORE.' });
    expect(parseShipCommand('clear')).toEqual({ do: 'clear' });
    expect(parseShipCommand('help')).toEqual({ do: 'help' });
    expect(parseShipCommand('panic')).toEqual({ error: 'UNKNOWN COMMAND: PANIC. TYPE HELP.' });
    expect(parseShipCommand('  ')).toBeNull();
  });
});
