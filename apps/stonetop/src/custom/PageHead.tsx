import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useRecords } from '@dice-jar/app';
import { Button, Select, Tooltip, useCopy } from '@dice-jar/browser';
import { gameUrl, characterUrl } from '@dice-jar/game-id';
import { getPlaybook } from '@/lib/constants';
import { Icon } from '@/ui/Icon/Icon';

/** The ID that opens the game, and the line under the head of a page. `children` are more buttons beside it. */
export function GameId({ children }: { children?: ReactNode }) {
  const { gameId = '' } = useParams();
  const [state, copy] = useCopy();
  const label = state === 'ok' ? 'Copied!' : state === 'fail' ? 'Copy failed' : 'Copy game ID';
  return (
    <>
      <p className="game-id">
        <span>
          Game ID: <b>{gameId}</b>
        </span>
        <Tooltip content={label} side="top">
          <Button
            className="game-id__copy"
            icon={<Icon name={state === 'ok' ? 'check' : 'copy'} size="small" />}
            aria-label={label}
            onPress={() => copy(gameId)}
          />
        </Tooltip>
        {children}
      </p>
      <div className="rule">
        <span />
      </div>
    </>
  );
}

/** The links to the other pages of the game: a row of them, and on a phone one list. The stylesheet shows one of the two. */
function PageLinks() {
  const { gameId = '' } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const base = gameUrl(gameId);
  const characters = (useRecords('c') ?? []).map(({ id, data }) => {
    const playbook = getPlaybook(data['playbook'])?.label ?? String(data['playbook']);
    const name = String(data['name'] ?? '').trim();
    return { value: characterUrl(gameId, id), label: name && name !== playbook ? `${name} — ${playbook}` : playbook };
  });
  const groups = [
    { label: 'Overview', options: [{ value: base, label: 'Party Overview' }] },
    {
      label: 'Playbooks',
      options: [
        { value: `${base}/gm`, label: 'GM Playbook' },
        { value: `${base}/steading`, label: 'Steading Playbook' },
      ],
    },
    ...(characters.length ? [{ label: 'Characters', options: characters }] : []),
  ];
  return (
    <>
      <nav className="pages" aria-label="Switch page">
        {groups
          .flatMap((g) => g.options)
          .map(({ value, label }) => (
            <Link key={value} className="pages__link" to={value} aria-current={value === pathname ? 'page' : undefined}>
              {label}
            </Link>
          ))}
      </nav>
      <div className="pages-list">
        <Select label="Switch to another page" groups={groups} value={pathname} onChange={(to) => void navigate(to)} />
      </div>
    </>
  );
}

/** The head of a character, the steading and the GM playbook. `children` is the title. */
export function PageHead({ icon, line, text, children }: { icon?: ReactNode; line?: string; text?: string; children: ReactNode }) {
  return (
    <div className="page-head">
      <PageLinks />
      <div className="page-head__title">
        {icon}
        {children}
      </div>
      {line && <p className="page-head__line">{line}</p>}
      <GameId />
      {text && <p className="page-head__text">{text}</p>}
    </div>
  );
}
