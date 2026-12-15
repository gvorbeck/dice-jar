import { memo } from 'react';
import { Collapse, Heading, Stack, Text } from '@/ui';

interface GmMove {
  name: string;
  text: string;
  example: string;
  page: string;
}

// Stonetop (Book 1), pp. 178-188. Each entry quotes the book's definition and one of its examples.
const BASIC_MOVES: GmMove[] = [
  {
    name: 'Announce trouble (future or offscreen)',
    text: 'Trouble almost always provokes a reaction, or at least gets folks worrying and cranks up the tension.',
    example:
      '“WHOOMP WHOOMP WHOOMP! Rhianna, there’s a banging at your door, waking you up from that much-needed sleep. Lowri’s calling your name and you hear the watch-bells clanging. What do you do?”',
    page: 'pp. 179-180',
  },
  {
    name: 'Reveal an unwelcome truth',
    text: 'Establish something as true, something that they really wish wasn’t.',
    example:
      '“What happened here recently? Well, there’s like a dozen sets of prints in the mud, all churned up like there was a fight. A few splashes of blood, too, on the foliage. It’s pretty clear Lowri got jumped by the crinwin.”',
    page: 'pp. 179-180',
  },
  {
    name: 'Ask a provocative question',
    text: 'Ask a question that spurs a decision or response, even if it’s just an emotional response or a decision not to act.',
    example:
      '“Caradoc, you come in at the very end of all this, I think. You saw that cloud of smoke billowing out of Vahid’s mouth. And there’s Vahid, just acting totally normal about everything. What’s going through your head right now?”',
    page: 'pp. 180-181',
  },
  {
    name: 'Put someone in a spot',
    text: 'This is a more aggressive version of announcing trouble—they’ve got to do something, now, or it’ll get ugly.',
    example:
      '“So close! You make the jump, but smack into the bough. You slip, just barely grabbing on. You’re hanging from that bough like this, gasping for air, like 80 feet up, and your grip is starting to go. What do you do?”',
    page: 'pp. 180-181',
  },
  {
    name: 'Use up their resources',
    text: 'Something happens that whittles away at their stuff, or that takes it away from them entirely.',
    example:
      '“It’s been like an hour since you came down here. I think your torch is getting low. Like, you’ve got maybe ten minutes of light left? What do you do?”',
    page: 'pp. 181-182',
  },
  {
    name: 'Turn their move back on them',
    text: 'Take the move they were making, and flip it somehow.',
    example:
      '“A miss, huh? Tell you what, ask one of the Seek Insight questions anyhow, but you’ll have disadvantage to do anything BUT act on the answer.”',
    page: 'pp. 182-183',
  },
  {
    name: 'Demonstrate a downside',
    text: 'Show the limits of their moves, or the baggage that comes with being (e.g.) the Heavy.',
    example:
      '“Your spear jabs in, and the aurochs bellows, but then it rears and twists and the spear’s shaft snaps off. You’re left holding half of a stick.”',
    page: 'pp. 182-183',
  },
  {
    name: 'Hurt someone',
    text: 'Inflict a specific, problematic injury or wound on a PC or an NPC they care about. Something more than just losing HP.',
    example: '“He stabs you in the thigh and you feel your leg buckle.”',
    page: 'p. 184',
  },
  {
    name: 'Separate them',
    text: 'Split the party. Put foes or obstacles between them. Have someone fall behind. Have a follower or other NPC go missing.',
    example:
      '“Blodwen, after maybe twenty minutes of pushing through the tall grass, you all get a little spread out and you realize you can’t see anyone else. At first you can hear them so no big deal, but then the sound of them moving through the grass is lost in the constant wind. What do you do?”',
    page: 'pp. 185-186',
  },
  {
    name: 'Capture someone',
    text: 'On a soft version of this move, capture them but stay in the scene, giving them a chance to escape (or others a chance to rescue them).',
    example: '“Brennan whistles and Ragan, calm and quick as anything, he just grabs Blodwen and spins her around, knife to her throat.”',
    page: 'pp. 186-187',
  },
  {
    name: 'Offer an opportunity (with or without a cost)',
    text: 'Give them an opening, a chance to act.',
    example:
      '“They’re not taking the bait, Rhianna. But if you made a show of heading out of camp and leaving Andras and Blodwen there alone? That’d do it. What do you do?”',
    page: 'pp. 186-187',
  },
  {
    name: 'Tell them the consequences/requirements',
    text: 'Use this move as an interrupt, as a way to clarify the fiction and set the stakes when they say they want to do a thing.',
    example: '“If you do that, cool, but you won’t have a chance to get clear. You’ll be caught in the blast for sure. You do it?”',
    page: 'p. 187',
  },
  {
    name: 'Advance towards impending doom',
    text: 'When you make this move, you decide that one of those grim portents has come to pass, and show it to the characters.',
    example:
      '“So, you’re stabbing at it over your shoulder, but stumbling around as you do. And I think, yeah, you kill it, but you end up staggering back into one of the old columns. There’s this loud CRACK and some creaking and dust starts to pour down from the ceiling. Vahid, you see this happen, what do you do?”',
    page: 'p. 188',
  },
];

// Stonetop (Book 1), pp. 317-321: the exploration moves, as used on a journey.
const EXPLORATION_MOVES: GmMove[] = [
  {
    name: 'Provide a choice of paths',
    text: 'Present the proverbial fork in the road and ask them which way they go.',
    example:
      '“Okay, the sleds are loaded. Are you going to head back the way you came? The crinwin will almost certainly notice you if you do. Or you could cut deeper into the Woods and try to circle around them, but that’ll take longer. What do you do?”',
    page: 'pp. 317-318',
  },
  {
    name: 'Hint at more than meets the eye',
    text: 'Drop a hint that there’s something interesting here, a discovery to be discovered or a lie to be uncovered.',
    example:
      '“Blodwen, while Rhianna and her crew are butchering the bear, you get this... feeling. Like, sort of a chill, and not just from the cold. You think you’re being watched. What do you do?”',
    page: 'pp. 318-319',
  },
  {
    name: 'Offer riches at a price',
    text: 'Show them something valuable, but costly or difficult to get. Then sit back and see if they think it’s worth it.',
    example:
      '“You know, if that is a crinwin nest—and it sure looks like one—there’s probably all sorts of stolen stuff up there. Like, all the things they’ve swiped from people this past year. Maybe even your grandmother’s ring, Caradoc. What do you do?”',
    page: 'pp. 318-319',
  },
  {
    name: 'Present a discovery',
    text: 'Discoveries are interesting things that the PCs find but that aren’t inherently or immediately dangerous.',
    example:
      '“Yeah, Vahid, now that you’re closer, and looking up at it, you can see that it’s definitely a nest. A papery thing, like a wasp nest, but way, way bigger. This must be what the crinwin live in. What do you do?”',
    page: 'pp. 318-319',
  },
  {
    name: 'Point to a looming danger',
    text: 'This is the claw-print in the mud, the wolves howling in the distance.',
    example:
      '“Blodwen, as you sniff the air, you catch the unmistakable scent of a predator, one of the bears, you’re sure of it. And not coming from the cave… it’s coming from the east, towards the Stream. What do you do?”',
    page: 'p. 319',
  },
  {
    name: 'Introduce a danger, person, or faction',
    text: 'With this move, you’re putting a danger on screen. You’re not pointing to it, it’s not looming, it’s here, what do you do?',
    example:
      '“Okay, so you all creep towards the Stream. You hear the rush of water, and then you see it. It’s huge, like a horse but stouter, pacing back and forth at an opening in the ice. Its snout darts into the water and pops up with one of those silvery, scaly slug-things that you sometimes see in the Stream, and it just gobbles it down. Ugh. What do you do?”',
    page: 'pp. 320-321',
  },
  {
    name: 'Bar the way',
    text: 'They encounter an obstacle, or hit a dead end, or discover they lack something needed to move ahead.',
    example:
      '“It’s just not going to happen, Caradoc. You can barely scale the bluff yourself, and don’t see any way to drag those sleds up here laden with bear meat. And it’s not like there’s anything up on the Flats for you to tie a rope around, either.”',
    page: 'pp. 320-321',
  },
];

// Stonetop (Book 1), pp. 502-507: the homefront moves.
const HOMEFRONT_MOVES: GmMove[] = [
  {
    name: 'Introduce someone interesting',
    text: 'Put someone new in front of the PCs.',
    example:
      '“Before you even finish, there’s a bit of a commotion. A small group of strangers is coming down the path from the West Road. Four of them, with a couple wheelbarrows piled with stuff. They’ve got the look of Delvers… and, gods above, that must be all of their worldly possessions there. Fion’s already heading that way, what do you do?”',
    page: 'pp. 502-503',
  },
  {
    name: 'Reveal simmering tensions',
    text: 'Use this move to set up a future conflict, either among NPCs or between NPCs and PCs.',
    example:
      '“Tegwen is just glaring daggers at Seren, y’know? And Seren’s just blithely ignoring it, playing it off like she doesn’t notice, and you think she’s taking longer than she needs to, just to rile Tegwen up. She actually winks at you when she catches you watching. What do you do?”',
    page: 'pp. 502-504',
  },
  {
    name: 'Present a want or need',
    text: 'Someone asks for help, or clearly needs it, or makes their wishes known.',
    example:
      '“It’s not much warmer inside. Cerys and the kids are all wrapped in blankets, and the hearth is banked low. They’ve all got that gaunt look, and little Hewyl’s got a bad-sounding cough. What do you do?”',
    page: 'pp. 503-504',
  },
  {
    name: 'Show how others really feel',
    text: 'Reveal the inner lives of your NPCs, in a way that provokes a response or adds tension to a scene.',
    example:
      '“When you turn back, Andras is like, slack jawed and staring at Blodwen as she goes. Then he realizes you’re looking at him and blushes. What do you do?”',
    page: 'pp. 503-504',
  },
  {
    name: 'Draw out their feelings',
    text: 'Have an NPC invite or prompt a PC to open up, to talk, to process what they’re going through.',
    example:
      '“Gwendyl takes one look at your face and drops what she’s doing and just wraps you in this great big hug. ‘Shh, it’s all right. There, there.’ What do you do?”',
    page: 'p. 504',
  },
  {
    name: 'Change a relationship',
    text: 'A loved one grows distant. A friendship is lost. A peer becomes a rival. A couple calls it quits.',
    example:
      '“Actually, Blodwen… over the next few weeks, you notice Tegwen and Elios talking a lot. Well, Tegwen’s talking, mostly, but Elios does a lot of nodding. Which is odd, cuz those two never agree on anything.”',
    page: 'p. 505',
  },
  {
    name: 'Oppose their wishes',
    text: 'Have NPCs object to the PCs’ plans, or get in the way, or need to be convinced.',
    example:
      '“‘What in Tor’s name do you think you’re doing?’ It’s Glenys, stomping towards you, one of the sanctified stones in her hand. ‘I won’t have your sorcery just out where anyone can stumble on it!’”',
    page: 'p. 505',
  },
  {
    name: 'Remind them of their obligations',
    text: 'Point out something that needs doing or that is expected of them.',
    example:
      '“Sawyl’s got a pile of backed-up work, and he looks tired as hell. ‘Oh, good, you’re up. Gimme a hand with these, will you?’ He hasn’t noticed your gear or your traveling clothes. What do you do?”',
    page: 'p. 506',
  },
  {
    name: 'Start a conflict or crisis',
    text: 'Bring simmering tensions to a boil.',
    example:
      '“There’s a commotion over in the corner. ‘Oh you son of a…’ and, Rhianna, your crew is like holding Glaw back from Iwan, and Iwan’s got his new buddies around him, and he’s just sneering back like he wants Glaw to come at him, what do you?”',
    page: 'p. 506',
  },
  {
    name: 'Play them against each other',
    text: 'Set up a triangle between two PCs and an NPC.',
    example:
      '“Elios fixes you with those sad eyes. ‘I sure don’t want your job, Rhianna. But if you don’t do something about Vahid, and Caradoc, and get those boys in line, then folks are going to stop listening to you. Including me.’ What do you do?”',
    page: 'p. 507',
  },
];

const MoveList = ({ moves }: { moves: GmMove[] }) => (
  <div>
    {moves.map((move) => (
      <Collapse key={move.name} label={move.name}>
        <Stack gap={2}>
          <Text>{move.text}</Text>
          <Text italic>{move.example}</Text>
          <Text size="xs" color="muted">{`Stonetop, ${move.page}`}</Text>
        </Stack>
      </Collapse>
    ))}
  </div>
);

export const GmMoves = memo(() => (
  <div>
    <MoveList moves={BASIC_MOVES} />
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Exploration
      </Heading>
      <MoveList moves={EXPLORATION_MOVES} />
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Homefront
      </Heading>
      <MoveList moves={HOMEFRONT_MOVES} />
    </div>
  </div>
));
