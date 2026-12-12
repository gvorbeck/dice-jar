// PSG p. 21: the Panic table, rows 01-20 of the Panic Die (1d20).
// shortcut: timed [+] and [-] (Adrenaline rush, Overwhelmed, Rage, Heart attack) stay in the log for the player to type, upgrade when the sheet tracks timed effects.
// shortcut: Stress for other crew (Jumpy, Rage) stays in the log for each player to apply, upgrade when one roll can change other sheets.
// shortcut: a Condition goes on the sheet as text, and the rolls it changes (Spiraling, Nightmares, Doomed) do not apply it, upgrade when Conditions are stored as rules.

export interface PanicRow {
  name: string;
  text: string;
  gain?: number;
  /** Dice of Stress to reduce. */
  relief?: string;
  minStress?: number;
  /** The text after "Gain a new Condition:" goes on the sheet. */
  condition?: true;
}

export const PANIC: readonly PanicRow[] = [
  { name: 'Adrenaline rush', text: '[+] on all rolls for the next 2d10 minutes. Reduce Stress by 1d5.', relief: '1d5' },
  { name: 'Nervous', text: 'Gain 1 Stress.', gain: 1 },
  { name: 'Jumpy', text: 'Gain 1 Stress. All Close crewmembers gain 2 Stress.', gain: 1 },
  { name: 'Overwhelmed', text: '[-] on all rolls for the next 1d10 minutes. Increase Minimum Stress by 1.', minStress: 1 },
  { name: 'Coward', text: 'Gain a new Condition: You must make a Fear Save to engage in violence, otherwise you flee.', condition: true },
  {
    name: 'Frightened',
    text: 'Gain a new Condition: When encountering what frightened you, make a Fear Save [-] or gain 1d5 Stress.',
    condition: true,
  },
  { name: 'Nightmares', text: 'Gain a new Condition: Sleep is difficult, gain [-] on Rest Saves.', condition: true },
  { name: 'Loss of confidence', text: "Gain a new Condition: Choose one Skill and lose that Skill's bonus.", condition: true },
  { name: 'Deflated', text: 'Gain a new Condition: Whenever a Close crewmember fails a Save, gain 1 Stress.', condition: true },
  {
    name: 'Doomed',
    text: 'Gain a new Condition: You feel cursed and unlucky. All Critical Successes are instead Critical Failures.',
    condition: true,
  },
  {
    name: 'Suspicious',
    text: 'For the next week, whenever someone joins the crew (even if they only left for a short period of time), make a Fear Save or gain 1 Stress.',
  },
  {
    name: 'Haunted',
    text: 'Gain a new Condition: Something starts visiting the character at night. In their dreams. Out of the corner of their eye. And soon it will start making demands.',
    condition: true,
  },
  {
    name: 'Death wish',
    text: 'For the next 24 hours, whenever encountering a stranger or known enemy, make a Sanity Save or immediately attack them.',
  },
  {
    name: 'Prophetic vision',
    text: 'Character immediately experiences an intense hallucination or vision of an impending terror or horrific event. Increase Minimum Stress by 2.',
    minStress: 2,
  },
  { name: 'Catatonic', text: 'Become unresponsive and unmoving for 2d10 minutes. Reduce Stress by 1d10.', relief: '1d10' },
  { name: 'Rage', text: '[+] on all Damage rolls for the next 1d10 hours. All crewmembers gain 1 Stress.' },
  { name: 'Spiraling', text: 'Gain a new Condition: Panic Checks are at [-].', condition: true },
  // shortcut: the two extra rolls are left to the player (PANIC would make a new check), upgrade when the terminal can roll a table row alone.
  { name: 'Compounding problems', text: 'Roll twice on this table. Increase your Minimum Stress by 1.', minStress: 1 },
  // shortcut: Maximum Wounds come from the class and are not stored, so the -1 stays in the log, upgrade when the sheet stores them.
  {
    name: 'Heart attack / short circuit (androids)',
    text: 'Reduce Maximum Wounds by 1. Gain [-] on all rolls for 1d10 hours. Increase Minimum Stress by 1.',
    minStress: 1,
  },
  { name: 'Retire', text: 'Roll up a new character to play.' },
];
