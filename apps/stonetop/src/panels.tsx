import { Link, useParams } from 'react-router-dom';
import { gameUrl } from '@dice-jar/game-id';
import type { Panel } from '@dice-jar/app';

/** A page of the table that is not a character. */
function PageLink({ to, children }: { to: string; children: string }) {
  const at = gameUrl(useParams()['gameId'] ?? '');
  return (
    <Link className="btn" to={`${at}/${to}`}>
      {children}
    </Link>
  );
}
const Steading = () => <PageLink to="steading">Open Steading Playbook</PageLink>;
const Gm = () => <PageLink to="gm">Open GM Playbook</PageLink>;

const panels: Panel[] = [
  { id: 'steading', title: 'Stonetop', Body: Steading },
  { id: 'gm', title: 'GM Playbook', Body: Gm },
];
export default panels;
