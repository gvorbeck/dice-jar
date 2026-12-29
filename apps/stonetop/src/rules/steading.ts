// The lists of the steading playbook.
import type { GmImprovement, SteadingSize } from '@/model';

interface ImprovementOption {
  id: string;
  label: string;
  // When set, this option supersedes the option with id `replaces` once enabled —
  // the replaced option is hidden so only the upgrade shows (e.g. Stone Wall over Palisade).
  replaces?: string;
}

export interface SteadingImprovementListConfig {
  // Which SteadingData list field this section persists.
  fieldKey: 'resources' | 'fortifications';
  // Which gmImprovement category surfaces as auto-added extra items.
  gmCategory: GmImprovement['category'];
  fixedItems: string[];
  improvementItems: ImprovementOption[];
  addLabel: string;
  itemLabel: string;
}

export const RESOURCES_CONFIG: SteadingImprovementListConfig = {
  fieldKey: 'resources',
  gmCategory: 'resource',
  fixedItems: [
    'Farming (beans, potatoes, oats, barley)',
    'Hunting/trapping (fur, meat, hides)',
    'Distilling (whisky)',
    'Stone (collected from the Old Wall)',
    'Cistern (filled with rain, snow)',
    'Tradesfolk (midwife, potter, publican, smith, tanner)',
    "Trade: Gordin's Delve (metal, tools)",
    'Trade: Marshedge (textiles, herbs, glass)',
  ],
  improvementItems: [
    { id: 'aurochs-hunting', label: 'Aurochs hunting (meat, hide, horn)' },
    { id: 'harnessing-the-stream', label: 'Harnessing the Stream' },
    { id: 'inn', label: 'The Inn' },
    { id: 'mill', label: 'Mill' },
    { id: 'raincatching', label: 'Raincatching' },
  ],
  addLabel: 'Add resource',
  itemLabel: 'Custom resource',
};

export const FORTIFICATIONS_CONFIG: SteadingImprovementListConfig = {
  fieldKey: 'fortifications',
  gmCategory: 'fortification',
  fixedItems: ['Village militia', 'The Ringwall (low, stone)', '3 watchtowers', 'Spears & shields in every home', 'Some bows'],
  improvementItems: [
    { id: 'palisade', label: 'Palisade' },
    { id: 'standing-watch', label: 'Standing Watch' },
    { id: 'stone-wall', label: 'Stone Wall', replaces: 'palisade' },
    { id: 'weapons-of-war', label: 'Weapons of War' },
    { id: 'well-trained-militia', label: 'Well-Trained Militia' },
  ],
  addLabel: 'Add fortification',
  itemLabel: 'Custom fortification',
};

export const SIZES: { value: SteadingSize; label: string; description: string }[] = [
  { value: 'hamlet', label: 'Hamlet', description: '<50 people' },
  { value: 'village', label: 'Village', description: '150–350 people' },
  { value: 'town', label: 'Town', description: '500–1500 people' },
  { value: 'city', label: 'City', description: '2500+ people' },
];

const DRAFT_HORSES =
  'A pair of hardy draft horses, followers (*large*, *powerful*, *keen-nosed*, *hardy*): HP 10 each; Damage d6+3 (*hand*, *close*, *forceful*); Instinct: to panic; Cost: care & grooming.';
export const HERD_OF_HORSES = 'A herd of horses';

export const FIXED_ASSETS: { id: string; label: string }[] = [
  { id: 'draft-horses', label: DRAFT_HORSES },
  { id: 'plows', label: 'A pair of horse-drawn plows, iron' },
  { id: 'carts', label: 'A pair of carts (plus horse harness)' },
  { id: 'wagon', label: 'A wagon (plus horse harness)' },
];

export const TRAITS_COL_A = [
  'all thumbs',
  'ambitious',
  'beloved by everyone',
  'beautiful singing voice',
  'best cook',
  'best weaver',
  'blind',
  'braved the Ruined Tower',
  'cautious',
  'cheery',
  'chronic cough',
  'complains too much',
  'cowardly',
  'craves recognition',
  'curious',
  'dallied with the Fae years ago',
  'deaf',
  'desperately wants a child',
  'distills the best whisky',
  "doesn't pull their weight",
  'drunkard',
  'eagle-eye',
  'fearless',
  'foundling',
  'gathers herbs from the Wood',
  'gets the best deals',
  'gifted storyteller',
  'gods-fearing',
  'good with children',
  'happy-go-lucky',
  'has a beef with Marshedge',
  'has a good heart',
  'has a lot of backbone',
  'has a wandering eye',
  'has a way with animals',
  'has Fae blood in their veins',
  'has just terrible luck',
  'has lost their nerve',
  'has no respect for their elders',
  'has terrible nightmares',
];

export const TRAITS_COL_B = [
  'has the most children',
  'has their head in the clouds',
  'hates the Hillfolk',
  'hears voices',
  'humorless',
  'immaculate appearance',
  'jealous',
  'just got married',
  'keeps to themselves',
  'knows all the gossip',
  'lame',
  'likes to hurt things',
  'lived among the Forest Folk',
  'lost all their children',
  'lovesick',
  'loves their dogs',
  'loyal friend',
  'most handsome',
  'moved here recently',
  'must approve any marriages',
  'mute',
  'not afraid of deep water',
  'not too bright',
  'oldest',
  'orphan',
  'overprotective',
  'prettiest',
  'prideful',
  'reckless',
  'refuses to marry',
  'resents their lot in life',
  'runs everywhere',
  'sensitive',
  'simpleton',
  'slew many crinwin',
  'stoic',
  'stubborn',
  'suffers from fits',
  'swears they met the Pale Hunter',
  'tells the best jokes',
  'tender-hearted',
  "tends the Gods' Pavilion",
  'tends to the sick & injured',
  'touched',
  'very strong',
  'wants to have kids',
  'well-read',
  'well-traveled',
  'widowed',
  'will eat anything',
];

export const NPC_TRAITS = [...TRAITS_COL_A, ...TRAITS_COL_B];
