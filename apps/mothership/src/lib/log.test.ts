import { describe, expect, it } from 'vitest';
import { isBad, logParts } from './log';

describe('logParts', () => {
  it('marks the result words: SUCCESS and YOU HOLD IT TOGETHER live, FAILURE, FAILED and PANIC. alert', () => {
    expect(logParts('FEAR SAVE 71 VS 45. FAILURE. STRESS +1.')).toEqual([
      { text: 'FEAR SAVE 71 VS 45. ' },
      { text: 'FAILURE', tone: 'alert' },
      { text: '. STRESS +1.' },
    ]);
    expect(logParts('COMBAT 12 VS 40. SUCCESS.')[1]).toEqual({ text: 'SUCCESS', tone: 'live' });
    expect(logParts('PANIC CHECK 18 VS STRESS 7. YOU HOLD IT TOGETHER.')[1]).toEqual({ text: 'YOU HOLD IT TOGETHER', tone: 'live' });
    expect(logParts('PANIC CHECK 3 VS STRESS 7. PANIC. 03 JUMPY. GAIN 1 STRESS.')[1]).toEqual({ text: 'PANIC.', tone: 'alert' });
    expect(logParts('LOG CLEARED.')).toEqual([{ text: 'LOG CLEARED.' }]);
    // Another character's line starts with their name, which is never a result word.
    expect(logParts('FAILURE KID · COMBAT 05 VS 40. SUCCESS.')).toEqual([
      { text: 'FAILURE KID · COMBAT 05 VS 40. ' },
      { text: 'SUCCESS', tone: 'live' },
      { text: '.' },
    ]);
    // Only the first result word is marked: Panic table text can name others.
    expect(logParts('PANIC CHECK 10 VS STRESS 12. PANIC. 10 DOOMED. ALL CRITICAL SUCCESSES ARE INSTEAD CRITICAL FAILURES.')).toEqual([
      { text: 'PANIC CHECK 10 VS STRESS 12. ' },
      { text: 'PANIC.', tone: 'alert' },
      { text: ' 10 DOOMED. ALL CRITICAL SUCCESSES ARE INSTEAD CRITICAL FAILURES.' },
    ]);
  });
});

describe('isBad', () => {
  it('is true for a line that reports harm or an error and has no result word', () => {
    for (const line of [
      'HEALTH AT ZERO. WOUND 1 OF 3. ROLL ON WOUND TABLE. HEALTH RESET.',
      'WOUND TAKEN. 2 OF 3. ROLL ON WOUND TABLE.',
      'WOUNDS SET TO 3 OF 3. WARDEN MAKES A DEATH SAVE.',
      'STIMPAK. HEALTH +4. STRESS -1. ADVANTAGE ON ALL ROLLS FOR 1D10 MIN. DOSE 3 IN 24 HRS. OVERDOSE ROLL 2 UNDER 3. WARDEN MAKES A DEATH SAVE.',
      'STRESS SET TO 15.',
      'ROLL WHAT? TRY ROLL STRENGTH.',
      'STRESS NEEDS A NUMBER. TRY STRESS +1.',
      'UNKNOWN COMMAND: X. TYPE HELP.',
    ])
      expect(isBad(line), line).toBe(true);
  });
  it('is false for plain lines and lines with a result word', () => {
    for (const line of ['STRESS SET TO 9.', 'HEALTH SET TO 12.', 'WOUNDS SET TO 1 OF 3.', 'LOG CLEARED.', 'FEAR SAVE 71 VS 45. FAILURE.'])
      expect(isBad(line), line).toBe(false);
  });
});
