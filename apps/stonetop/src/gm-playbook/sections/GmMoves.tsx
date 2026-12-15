import { memo } from 'react';
import { Collapse, Heading, List, Stack, Text } from '@/ui';

interface BasicMove {
  name: string;
  text: string;
  example: string;
  page: string;
}

// Stonetop (Book 1), pp. 178-188. Each entry quotes the book's definition and one of its examples.
const BASIC_MOVES: BasicMove[] = [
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
    text: 'This is a more aggressive version of announcing trouble. They’ve got to do something, now, or it’ll get ugly.',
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

export const GmMoves = memo(() => (
  <div>
    <div>
      {BASIC_MOVES.map((move) => (
        <Collapse key={move.name} label={move.name}>
          <Stack gap={2}>
            <Text>{move.text}</Text>
            <Text italic>{move.example}</Text>
            <Text size="xs" color="muted">{`Stonetop, ${move.page}`}</Text>
          </Stack>
        </Collapse>
      ))}
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Exploration
      </Heading>
      <List
        variant="bullet"
        items={[
          'Provide a choice of paths',
          'Hint at more than meets the eye',
          'Offer riches at a price',
          'Present a discovery',
          'Point to a looming danger',
          'Introduce a danger, person, or faction',
          'Bar the way',
        ]}
      />
    </div>
    <div className="gm-playbook-subsection playbook-shared-subsection">
      <Heading as="h3" size="sm">
        Homefront
      </Heading>
      <List
        variant="bullet"
        items={[
          'Introduce someone interesting',
          'Reveal simmering tensions',
          'Present a want or need',
          'Show how others really feel',
          'Draw out their feelings',
          'Change a relationship',
          'Oppose their wishes',
          'Remind them of their obligations',
          'Start a conflict or crisis',
          'Play them against each other',
        ]}
      />
    </div>
  </div>
));
