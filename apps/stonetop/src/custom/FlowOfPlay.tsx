import { List } from './Rules';

/** `to`: a line of text and the step that it leads to. `not`: the players turned the offer down. */
const STEPS: { id: string; title: string; page: number; items: string[]; to: { text?: string; id: string; not?: true }[] }[] = [
  {
    id: 'A',
    title: 'First Adventure',
    page: 251,
    items: ['Setup questions', 'Set the scene (at home)', 'Drop your hook', 'See how folks react'],
    to: [
      { text: 'PCs take the hook', id: 'B' },
      { text: 'PCs ignore the hook', id: 'E', not: true },
    ],
  },
  {
    id: 'B',
    title: 'Expedition',
    page: 301,
    items: ['Preparations', 'Legs of travel/points of interest', 'Challenges, surprises, resolution'],
    to: [{ id: 'C' }],
  },
  {
    id: 'C',
    title: 'Aftermath',
    page: 490,
    items: ["Determine what's happened", 'Play out the return/post-crisis', 'See what follows', 'Transition to downtime'],
    to: [{ id: 'E' }],
  },
  {
    id: 'D',
    title: 'Crisis',
    page: 499,
    items: ['Trouble erupts at home', 'Play it out, see what happens', 'Quite possibly Meet With Disaster'],
    to: [
      { text: 'PCs stay home', id: 'C' },
      { text: 'PCs head out in response', id: 'B' },
    ],
  },
  {
    id: 'E',
    title: 'Downtime',
    page: 496,
    items: ['Zoom out, deal with logistics', 'Establish goals and intentions', 'Play out situations as needed', 'Show the passing of time'],
    to: [
      { text: 'As a hard GM move', id: 'D' },
      { text: 'Opportunity, threat(s), or requirement', id: 'B' },
      { text: 'Eventually', id: 'F' },
    ],
  },
  {
    id: 'F',
    title: 'Seasons Change',
    page: 516,
    items: ['Zoom out, deal with logistics', 'Establish goals and intentions', 'Play out situations as needed', 'Show the passing of time'],
    to: [
      { text: 'Threat(s)', id: 'D' },
      { text: 'Opportunity or threat(s)', id: 'B' },
      { text: 'Quiet (for now)', id: 'E' },
    ],
  },
];

/** The pattern of a game over many sessions, with links from step to step. */
export const FlowOfPlay = () => (
  <div className="flow">
    <p>
      Over multiple sessions, a game of <em>Stonetop</em> generally follows this pattern. Each node is labeled — follow the connections to
      see where play goes next.
    </p>
    {STEPS.map(({ id, title, page, items, to }) => (
      <div key={id} className="flow__step" id={`node-${id}`}>
        <span className="flow__id">{id}</span>
        <b>{title}</b>
        <small>(Book I, page {page})</small>
        <List items={items} />
        <ul className="flow__next">
          {to.map((x) => (
            <li key={x.id} data-not={x.not}>
              {x.text && `${x.text} → `}
              <a href={`#node-${x.id}`}>go to {x.id}</a>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);
