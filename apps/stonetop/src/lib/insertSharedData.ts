export const INSERT_INSTINCT_OPTIONS = [
  { value: 'denial', label: 'DENIAL', description: 'To refuse to accept that you are dead.' },
  { value: 'obsession', label: 'OBSESSION', description: 'To pursue your Terrible Purpose no matter what.' },
  { value: 'ennui', label: 'ENNUI', description: 'To bemoan your condition, to wish for release.' },
] as const;

export const INSERT_PURPOSE_OPTIONS = [
  {
    value: 'longing',
    label: 'LONGING',
    namePrompt: 'Name the person or persons you refuse to let go of.',
    namePlaceholder: 'Name the person or persons…',
    triggers: [
      'When you ***spend the night watching them***, regain all your HP or clear all your debilities.',
      'When they ***genuinely return your affections***, free of fear or horror, either regain all your HP and clear your debilities, or clear a consequence.',
      'When they ***rebuff you or recoil from you***, mark a consequence.',
      'When they ***die peacefully and pass through the Last Door***, so do you.',
      'Should they be ***taken from you violently***, mark the Final Consequence.',
    ],
  },
  {
    value: 'vengeance',
    label: 'VENGEANCE',
    namePrompt: 'Name the person or persons who must pay.',
    namePlaceholder: 'Name the person or persons…',
    triggers: [
      'When you ***spend the night wailing, howling, and raging in a lonely place***, regain all your HP or clear all your debilities.',
      'When you ***make one of them pay and ensure that they know why***, either regain all your HP and clear your debilities, or clear a consequence.',
      'When they ***defeat or escape you***, mark a consequence.',
      'When you ***kill the last of them***, pass through the Last Door.',
      "Should they ***die before you're finished with them***, mark the Final Consequence.",
    ],
  },
  {
    value: 'duty',
    label: 'DUTY',
    namePrompt: 'Name the task you refuse to leave undone.',
    namePlaceholder: 'Name the task…',
    triggers: [
      'When you ***spend the night working on your task***, regain all your HP or clear all your debilities.',
      'When you ***achieve a significant milestone towards your task***, either regain all your HP and clear your debilities, or clear a consequence.',
      'When you ***fail to perform your task or suffer a material setback***, mark a consequence.',
      'When the ***task is finally complete***, pass through the Last Door.',
      'Should the ***task become impossible to perform***, mark the Final Consequence.',
    ],
  },
] as const;

export const THRALL_INSTINCT_OPTIONS = [
  { value: 'fascination', label: 'FASCINATION', description: 'To explore your powers, your master, your new existence.' },
  { value: 'resistance', label: 'RESISTANCE', description: 'To struggle against your master and cling to your humanity.' },
  { value: 'shame', label: 'SHAME', description: 'To hide and deny your true nature.' },
];

export const THRALL_IMPULSE_OPTIONS = [
  { value: 'impulse-conflict', label: 'Stoke conflict, confusion, distrust' },
  { value: 'impulse-erode', label: 'Erode hope/faith/honor/self-image' },
  { value: 'impulse-hide', label: 'Hide/bury/smother things or ideas' },
  { value: 'impulse-deprive', label: 'Deprive others of what they need' },
  { value: 'impulse-harm', label: 'Inflict harm, cruelly and unnecessarily' },
  { value: 'impulse-desecrate', label: 'Desecrate/mutilate/ruin things of value' },
  { value: 'impulse-shock', label: 'Shock/terrify/horrify others' },
];

export const STRANGE_APPETITE_PICKS = [
  { value: 'blood', label: 'still-warm blood' },
  { value: 'marrow', label: 'bone & marrow' },
  { value: 'dying-breaths', label: 'dying breaths' },
  { value: 'brains', label: 'brains' },
  { value: 'rotting-meat', label: 'rotting meat' },
  { value: 'eyes', label: 'eyes' },
];

/** The inserts, in the order of the list that adds one. An ID is stored in the character, so it never changes. */
export const INSERTS = ['Revenant', 'Ghost', 'Thrall', 'Followers'];
