// PSG p. 29: the Wound table, one column per kind of injury, rows 00-09 of a d10.
// shortcut: the result text only; Bleeding, Stress and Damage over time stay for the player to track, upgrade when the sheet tracks them.

export type InjuryType = 'blunt' | 'bleeding' | 'gunshot' | 'fire' | 'gore';

export const INJURY_NAMES: Record<InjuryType, string> = {
  blunt: 'BLUNT FORCE',
  bleeding: 'BLEEDING',
  gunshot: 'GUNSHOT',
  fire: 'FIRE & EXPLOSIVES',
  gore: 'GORE & MASSIVE',
};

export const INJURIES: Record<InjuryType, readonly string[]> = {
  blunt: [
    'Knocked down.',
    'Winded. [-] until you catch your breath.',
    'Sprained Ankle. [-] on Speed Checks.',
    'Concussion. [-] on mental tasks.',
    'Leg or foot broken. [-] on Speed Checks.',
    'Arm or hand broken. [-] manual tasks.',
    'Snapped collarbone. [-] on Strength Checks.',
    'Back broken. [-] on all rolls.',
    'Skull fracture. [-] on all rolls.',
    'Spine or neck broken. Death Save.',
  ],
  bleeding: [
    'Drop held item.',
    'Lots of blood. Those Close gain 1 Stress.',
    'Blood in eyes. [-] until wiped clean.',
    'Laceration. Bleeding +1.',
    'Major cut. Bleeding +2.',
    'Fingers/toes severed. Bleeding +3.',
    'Hand/foot severed. Bleeding +4.',
    'Limb severed. Bleeding +5.',
    'Major artery cut. Bleeding +6.',
    'Throat slit or heart pierced. Death Save.',
  ],
  gunshot: [
    'Grazed. Knocked down.',
    'Bleeding +1.',
    'Broken rib.',
    'Fractured extremity.',
    'Internal bleeding. Bleeding +2.',
    'Lodged bullet. Surgery required.',
    'Gunshot wound to the neck.',
    'Major blood loss. Bleeding +4.',
    'Sucking chest wound. Bleeding +5.',
    'Headshot. Death Save.',
  ],
  fire: [
    'Hair burnt. Gain 1d5 Stress.',
    'Awesome scar. +1 Minimum Stress.',
    'Singed. [-] on next action.',
    'Shrapnel/large burn.',
    'Extensive burns. -1d10 Strength.',
    'Major Burn. -2d10 Body Save.',
    'Skin grafts required. -2d10 Body Save.',
    'Limb on fire. 2d10 Damage per round.',
    'Body on fire. 3d10 Damage per round.',
    'Engulfed in fiery explosion. Death Save.',
  ],
  gore: [
    'Vomit. [-] on next action.',
    'Awesome scar. +1 Minimum Stress.',
    'Digit mangled.',
    'Eyes gouged out.',
    'Ripped off flesh. -1d10 Strength.',
    'Paralyzed waist down.',
    'Limb severed. Bleeding +5.',
    'Impaled. Bleeding +6.',
    'Guts spooled on floor. Bleeding +7.',
    'Head explodes. No Death Save. You have died.',
  ],
};
