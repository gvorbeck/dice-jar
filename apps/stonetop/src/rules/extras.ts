// The book lists of the playbook sections that are only checks and answers (Book 1, the playbooks).
import type { CheckboxGroupItem, PlaybookFeatures, PlaybookType } from '@/model';

export interface AnswerPrompt {
  key: string;
  label: string;
}
interface ChecklistGroup {
  label?: string;
  items: (CheckboxGroupItem & { label: string })[];
  /** The most that can be checked. */
  max?: number;
  /** The group is off until this item is checked. */
  needs?: string;
  /** The group goes on with the one before it, so only a screen reader gets its label. */
  joined?: true;
  heading?: string;
  intro?: string;
  answerPrompts?: AnswerPrompt[];
}
type KeyOf<V> = { [K in keyof PlaybookFeatures]-?: PlaybookFeatures[K] extends V | undefined ? K : never }[keyof PlaybookFeatures];
export interface Extra {
  title: string;
  /** Where the checks are stored. */
  featureKey: KeyOf<Record<string, boolean>>;
  intro: string;
  introVariant?: 'xs';
  groups: ChecklistGroup[];
  /** Where the answers are stored. */
  answerKey?: KeyOf<Record<string, string>>;
  answersIntro?: string;
  answerPrompts?: AnswerPrompt[];
  outro?: string;
}

const HEAVY_VIOLENCE: Extra = {
  title: 'A History of Violence',
  featureKey: 'heavyViolence',
  intro: 'Just about everyone here talks about the time you… (pick 1 or 2)',
  groups: [
    {
      max: 2,
      items: [
        { id: 'deeds-drake', label: '… drove off a thunder drake that got too close to town.' },
        { id: 'deeds-hagr', label: '… killed that hagr in the Foothills.' },
        { id: 'deeds-crinwin', label: '… slew a dozen crinwin in one battle.' },
        { id: 'deeds-adventurers', label: '… tossed those adventurers out of town.' },
        { id: 'deeds-ivan', label: "… bested Ivan, the scariest bandit in Brennan's gang, the Claws." },
        { id: 'deeds-dragged', label: '… dragged yourself (and another?) into town, bleeding from a dozen wounds.' },
        { id: 'deeds-lightning', label: '… were struck by lightning and woke up covered in these marks.' },
      ],
    },
    {
      label: 'But folks are less keen to discuss… (pick 1 or 2)',
      max: 2,
      items: [
        { id: 'less-look', label: '… the look in your eye when you spilled all that blood.' },
        { id: 'less-hard-cases', label: '… those hard cases who showed up looking for you.' },
        { id: 'less-shouting', label: '… the shouting matches between you and your love.' },
        { id: 'less-claws', label: "… the time you spent as one of Brennan's Claws." },
        { id: 'less-urbgen', label: '… what happened to Urbgen, even if he did have it coming.' },
        { id: 'less-seizures', label: '… your uncontrollable seizures, where you claw those weird marks in the dirt.' },
      ],
    },
    {
      label: 'What keeps you up at night? (pick 1 or 2)',
      max: 2,
      items: [
        { id: 'night-temper', label: 'That thrice-damned temper of yours.' },
        { id: 'night-coming', label: "The worry that someone's coming after you." },
        { id: 'night-crinwin', label: 'The feeling that the crinwin are getting bolder.' },
        { id: 'night-brennan', label: "Wondering what Brennan's up to, now that he's the marshal of Marshedge." },
        { id: 'night-visions', label: 'Dark visions of things moving in the earth, restless, whispering, and hungry.' },
        { id: 'night-family', label: "The question of who'll look after your family when you get yourself killed." },
        { id: 'night-truth', label: "The worry that they'll all learn the truth about you, sooner or later." },
      ],
    },
  ],
};

const JUDGE_CHRONICLE: Extra = {
  title: 'The Chronicle',
  featureKey: 'judgeChronicle',
  intro:
    'The Judge of Aratis is charged with maintaining the Chronicle, a history of the community, its people, their knowledge, and their traditions. The nature of the lore contained in the Chronicle depends on your Background, but it is more than a mere book; it is a physical place. Decide on its physical structure.',
  groups: [
    {
      label: 'On the plus side, it… (choose 3)',
      max: 3,
      items: [
        { id: 'plus-vault', label: '… is a sturdy vault from the time of the Makers.' },
        { id: 'plus-room', label: '… has plenty of room to grow.' },
        { id: 'plus-underground', label: '… is hidden underground.' },
        { id: 'plus-sealed', label: '… has but one entrance, magically sealed.' },
        { id: 'plus-magics', label: '… bears minor magics to preserve its contents.' },
        { id: 'plus-warded', label: '… is warded against spirits and magic.' },
        { id: 'plus-quarters', label: '… includes your living quarters & office.' },
      ],
    },
    {
      label: 'But alas, it… (choose 2)',
      max: 2,
      items: [
        { id: 'alas-outskirts', label: '… sits on the outskirts, near the Old Wall.' },
        { id: 'alas-cramped', label: '… is cramped, chaotic, and overflowing.' },
        { id: 'alas-cellar', label: '… is little more than a crude cellar.' },
        { id: 'alas-haunted', label: '… seems to be haunted.' },
        { id: 'alas-artifacts', label: '… contains a few dangerous artifacts.' },
      ],
    },
  ],
  outro: 'Mark the location of the Chronicle on the Stonetop Playbook map.',
};

const JUDGE_LAWKEEPER: Extra = {
  title: 'The Lawkeeper',
  featureKey: 'judgeLawkeeper',
  intro: 'Her Judges say that Aratis has been with humanity since they first stacked one stone upon another and called it home.',
  groups: [
    {
      label: "In Stonetop's Pavillion of the Gods, Aratis's shrine is… (pick 1)",
      max: 1,
      items: [
        { id: 'shrine-hub', label: '… a hub of the community, a place of frequent rites, petitions, and celebrations' },
        { id: 'shrine-holidays', label: '… used only on high holidays, for each home keeps its own shrine above the hearth' },
        { id: 'shrine-neglected', label: '… neglected by most, tended only by you and a handful of believers' },
        { id: 'shrine-grim', label: '… a grim place of judgement and punishment, shunned by all but her chosen' },
        { id: 'shrine-new', label: '… newly established, cramped and spare' },
      ],
    },
    {
      label: 'Of her true disciples, Aratis demands… (choose 3)',
      max: 3,
      items: [
        { id: 'demands-truth', label: '… truth, honesty, and forthrightness' },
        { id: 'demands-hospitality', label: '… hospitality, freely given to all who ask for it' },
        { id: 'demands-punishment', label: '… the punishment of thieves & oathbreakers' },
        { id: 'demands-diet', label: '… adherence to strict rules of diet and dress' },
        { id: 'demands-authority', label: '… respect for authority, property, and rank' },
      ],
    },
  ],
};

const LIGHTBEARER_PRAISE_THE_DAY: Extra = {
  title: 'Praise the Day',
  featureKey: 'lightbearerPraiseTheDay',
  intro: 'You are the appointed servant of Helior the Daybringer, god of the sun and light, beacon of hope and mercy.',
  groups: [
    {
      label: 'The worship of Helior is… (choose 1)',
      max: 1,
      items: [
        { id: 'worship-ancient', label: '… ancient, widespread, and well-known' },
        { id: 'worship-lygos', label: '… most common in Lygos and the south' },
        { id: 'worship-new', label: '… a new thing, still unheard of by many' },
        { id: 'worship-old', label: '… an old thing, forgotten by most' },
        { id: 'worship-persecuted', label: '… widely persecuted' },
      ],
    },
    {
      label: 'He is worshipped through… (choose 1 or 2)',
      max: 2,
      items: [
        { id: 'how-hymns', label: '… solemn hymns' },
        { id: 'how-meditation', label: '… serene meditation' },
        { id: 'how-song', label: '… joyful song' },
        { id: 'how-denial', label: '… ascetic denial' },
        { id: 'how-dancing', label: '… fervent dancing' },
        { id: 'how-ceremonies', label: '… formal ceremonies' },
        { id: 'how-drugs', label: '… drugs & intoxicants' },
        { id: 'how-pain', label: '… pain & sacrifice' },
      ],
    },
    {
      label: "In Stonetop's Pavilion of the Gods, Helior's shrine has… (choose 1)",
      max: 1,
      items: [
        { id: 'shrine-honor', label: '… the place of highest honor, even if Tor is more popular' },
        { id: 'shrine-tended', label: '… been well-tended and given due respect' },
        { id: 'shrine-restored', label: '… recently been restored/established, perhaps by you' },
        { id: 'shrine-better-days', label: '… seen better days, for certain' },
      ],
    },
    {
      label: 'Your predecessor, the previous Lightbearer… (choose 2 or 3)',
      max: 3,
      items: [
        { id: 'pred-legend', label: '… lived long ago, a figure of legend' },
        { id: 'pred-martyred', label: '… was martyred for their faith' },
        { id: 'pred-sorcerer', label: '… died facing a mighty sorcerer or demon' },
        { id: 'pred-beauty', label: '… wrote many works of sublime beauty' },
        { id: 'pred-below', label: '… faced one of the Things Below' },
        { id: 'pred-peacefully', label: '… died in their bed, peacefully' },
        { id: 'pred-ascended', label: '… ascended bodily into the heavens' },
        { id: 'pred-reincarnated', label: '… was reincarnated—as you' },
      ],
    },
    {
      label: 'You came into your powers… (choose 1)',
      max: 1,
      items: [
        { id: 'powers-study', label: '… through years of study and devotion' },
        { id: 'powers-passed', label: '… when your predecessor passed them on' },
        { id: 'powers-suddenly', label: '… suddenly, at a moment of great need' },
        { id: 'powers-visitation', label: '… after a visitation from Helior or one of his servants' },
        { id: 'powers-first-laid', label: '… when you first laid eyes upon the ___' },
      ],
    },
  ],
};

const MARSHAL_WAR_STORIES: Extra = {
  title: 'War Stories',
  featureKey: 'marshalWarStories',
  introVariant: 'xs',
  intro: 'The last time the militia saw serious action, it was… (pick 1)',
  groups: [
    {
      max: 1,
      items: [
        { id: 'action-crinwin', label: '…to repel a nighttime raid by crinwin from the Great Wood.' },
        { id: 'action-bandits', label: "…to drive off bandits who'd taken up near the Ruined Tower." },
        { id: 'action-hillfolk', label: '…to fend off Hillfolk pursuing a blood feud.' },
        { id: 'action-brennan', label: '…against Brennan and his Claws, before they settled in Marshedge.' },
        { id: 'action-hagr', label: '…to face a brutish hagr, come down from the Foothills to wreak havoc.' },
        { id: 'action-beasts', label: "…to hunt down beasts (wolves, drakes, or bears maybe?) who'd been preying on the village." },
      ],
    },
  ],
  answerKey: 'marshalWarStoriesAnswers',
  answersIntro: 'Answer at least 3 of the following questions about that action:',
  answerPrompts: [
    { key: 'when', label: 'When exactly did it happen?' },
    { key: 'lost', label: 'Who lost their life, and who mourns them?' },
    { key: 'maimed', label: 'Who from Stonetop was maimed, and how?' },
    { key: 'saved', label: 'Who saved the day, and how?' },
    { key: 'escape', label: 'How did the enemy get away, and whom do you still blame for it?' },
    { key: 'honor', label: 'Who comported themselves with honor?' },
    { key: 'bugging', label: "What's been bugging you about it ever since?" },
    { key: 'worried', label: "What's got you even more worried now?" },
  ],
};

const RANGER_SOMETHING_WICKED: Extra = {
  title: 'Something Wicked This Way Comes',
  featureKey: 'rangerSomethingWicked',
  introVariant: 'xs',
  intro:
    "You know firsthand that trouble is out there, and like it or not, one of these days the folk of Stonetop are going to have to face it. What is it that you're so worried about? (choose 1)",
  groups: [
    {
      max: 1,
      items: [
        { id: 'threat-great-wood', label: 'A dark, unwholesome presence lurking in the Great Wood' },
        { id: 'threat-ruined-tower', label: 'A strange, furtive figure seen near the Ruined Tower' },
        { id: 'threat-foothills', label: 'Something big & savage stalking the northern foothills' },
        { id: 'threat-suarachan', label: "Whatever's made the lizard-like suarachan of Ferrier's Fen so bold" },
        { id: 'threat-hillfolk', label: 'That of which the Hillfolk refuse to speak' },
      ],
    },
  ],
  answerKey: 'rangerSomethingWickedAnswers',
  answersIntro: 'Then, answer at least 3 of the following questions about this threat:',
  answerPrompts: [
    { key: 'what', label: 'What, exactly, do you think it is?' },
    { key: 'saw', label: 'What did you see, and how close did you have to get to see it?' },
    { key: 'lost', label: 'Whom or what have you lost to it?' },
    { key: 'left', label: 'What did it leave behind?' },
    { key: 'wants', label: 'What do you think it wants?' },
    { key: 'refuses', label: 'Who refuses to believe you?' },
    { key: 'more', label: 'Who can tell you more, if you can only convince them?' },
  ],
};

const SEEKER_COLLECTION: Extra = {
  title: 'Collection',
  featureKey: 'seekerCollection',
  introVariant: 'xs',
  intro: 'In your travels and investigations you have acquired arcana—artifacts of power and mystery.',
  groups: [
    {
      heading: '**MAJOR ARCANA**',
      intro: 'Your Background grants you 1 major arcanum. Answer at least 2 questions about it:',
      items: [
        { id: 'major-acquired', label: 'Where did you acquire it?' },
        { id: 'major-wrest', label: 'From whose grasp did you wrest it?' },
        { id: 'major-wants', label: 'Who else wants it?' },
        { id: 'major-cost', label: 'What did it cost you?' },
      ],
      answerPrompts: [{ key: 'major-unlocked', label: 'When and how did you begin to unlock its mysteries?' }],
    },
    {
      heading: '**MINOR ARCANA**',
      intro:
        'Go to your Arcana tab and add 3 random minor arcana. Choose one whose secrets you have unlocked, one you have not yet mastered, and one you have not yet found.',
      items: [],
      answerPrompts: [
        {
          key: 'minor-mastered',
          label: 'Minor arcana — mastered: Where is it now? How did you come to master it?',
        },
        {
          key: 'minor-unmastered',
          label: 'Minor arcana — unmastered: Where is it? How did you find it?',
        },
        {
          key: 'minor-unfound',
          label: 'Minor arcana — not yet found: What do you know about it?',
        },
      ],
    },
  ],
  answerKey: 'seekerCollectionAnswers',
};

const WOULD_BE_HERO_FEAR_ANGER: Extra = {
  title: 'Fear & Anger',
  featureKey: 'wouldBeHeroFearAnger',
  introVariant: 'xs',
  intro:
    'When you **burn with righteous anger** (triggered by what you chose below), hold 2 Resolve. Spend Resolve 1-for-1 to set aside fear and doubt, act with uncanny speed, inspire allies, strike hard (+1d4 damage, *forceful*), or keep your footing despite what befalls you.',
  groups: [
    {
      label: 'What do you fear most? (choose 1, maybe 2)',
      max: 2,
      items: [
        { id: 'fear-fire', label: 'Fire, burning, the smell of charred flesh' },
        { id: 'fear-seriously', label: "That they won't take you seriously" },
        { id: 'fear-cutout', label: "That you really aren't cut out for this" },
        { id: 'fear-death', label: 'The death of your family or loved ones' },
        { id: 'fear-alone', label: 'Being alone and helpless' },
        { id: 'fear-violence', label: 'Violence, bloodshed, and pain' },
        { id: 'fear-monsters', label: 'Monsters' },
        { id: 'fear-capable', label: "What you're capable of" },
        { id: 'fear-must', label: 'What you must do' },
      ],
    },
    {
      label: 'What makes you burn with righteous anger? (choose 2, maybe 3)',
      max: 3,
      items: [
        { id: 'anger-bullying', label: 'Bullying, slavery, and oppression' },
        { id: 'anger-cruelty', label: 'Wanton cruelty and unnecessary suffering' },
        { id: 'anger-injustice', label: 'Injustice and inequality' },
        { id: 'anger-cowardice', label: 'Cowardice, treachery, and selfishness' },
        { id: 'anger-beauty', label: 'The despoiling of beauty and innocence' },
        { id: 'anger-loved', label: 'Threats to your loved ones' },
        { id: 'anger-innocent', label: 'Violence to children, animals, the innocent' },
        { id: 'anger-nature', label: 'Perversions of nature' },
      ],
    },
  ],
  answerKey: 'wouldBeHeroFearAngerAnswers',
  answerPrompts: [
    { key: 'when', label: 'When did your fear or anger last cause you trouble?' },
    { key: 'what', label: 'What did you do?' },
    { key: 'outcome', label: 'How did it turn out?' },
  ],
};

const LOCATION_ITEMS = [
  { id: 'tales-lost-great-wood', label: 'the Great Wood' },
  { id: 'tales-lost-flats', label: 'the Flats' },
  { id: 'tales-lost-steplands', label: 'the Steplands' },
  { id: 'tales-lost-ferriers-fen', label: "Ferrier's Fen" },
  { id: 'tales-lost-foothills', label: 'the Foothills' },
  { id: 'tales-lost-huffel-peaks', label: 'the Huffel Peaks' },
];

const TALE_ITEMS = [
  { id: 'tales-lost', label: '… got lost in (choose 1):' },
  { id: 'tales-crinwin', label: '… were on watch when the crinwin raided' },
  { id: 'tales-ruined-tower', label: '… dared each other to explore the Ruined Tower' },
  { id: 'tales-hillfolk', label: '… managed to rile up a small band of Hillfolk' },
  { id: 'tales-labyrinth', label: '… braved the Labyrinth, just a little' },
  { id: 'tales-book', label: "… stole that crazy old man's book" },
  { id: 'tales-barrow', label: '… went poking about the old Barrow Mounds' },
];

const OUTCOME_ITEMS = [
  { id: 'outcome-running', label: '… running for your life from ___' },
  { id: 'outcome-blow', label: '… landing a well-placed blow' },
  { id: 'outcome-gathering', label: '… interrupting a strange, creepy gathering' },
  { id: 'outcome-beast', label: "… stumbling on a beast, bigger'n anything" },
  { id: 'outcome-treasure', label: '… with a sack full of treasure' },
  { id: 'outcome-hire', label: '… getting ___ to fight them for you' },
  { id: 'outcome-ghost', label: '… face to face with a ghost/Fae/demon' },
  { id: 'outcome-runes', label: '… finding those strange old runes' },
  { id: 'outcome-fellow', label: '… getting to know that fine-looking fellow/lady/person/couple' },
];

const LEFTOVER_ITEMS = [
  { id: 'left-story', label: '… a story no one believes.' },
  { id: 'left-scar', label: '… a nasty scar; wanna see?' },
  { id: 'left-nightmare', label: '… the occasional nightmare.' },
  { id: 'left-map', label: '… this map with runes no one can read.' },
  { id: 'left-key', label: '… this key that opens who-knows-what.' },
];

const FOX_TALL_TALES: Extra = {
  title: 'Tall Tales',
  featureKey: 'foxTallTales',
  intro:
    'Someone like you gets into all sorts of trouble, whether you mean to or not. Mix and match the following to come up with a couple of your more memorable adventures, and write them down in the space at the bottom of this column.\n\nThere was that time that you… (choose 1 per tale)',
  groups: [
    { label: 'There was that time that you… (choose 1 per tale)', items: TALE_ITEMS.slice(0, 1), joined: true },
    { label: '… got lost in (choose 1):', items: LOCATION_ITEMS, max: 1, needs: 'tales-lost', joined: true },
    { label: 'Other tales', items: TALE_ITEMS.slice(1), joined: true },
    { label: 'And you ended up… (choose 1 or 2 per tale)', items: OUTCOME_ITEMS },
    { label: "But all you've got left to show for it is…", items: LEFTOVER_ITEMS },
  ],
};

export const EXTRAS: Partial<Record<PlaybookType, Extra[]>> = {
  fox: [FOX_TALL_TALES],
  heavy: [HEAVY_VIOLENCE],
  judge: [JUDGE_CHRONICLE, JUDGE_LAWKEEPER],
  lightbearer: [LIGHTBEARER_PRAISE_THE_DAY],
  marshal: [MARSHAL_WAR_STORIES],
  ranger: [RANGER_SOMETHING_WICKED],
  seeker: [SEEKER_COLLECTION],
  'would-be-hero': [WOULD_BE_HERO_FEAR_ANGER],
};
