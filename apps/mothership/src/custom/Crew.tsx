import { Link, useParams } from 'react-router-dom';
import { useRecords, type Section } from '@dice-jar/app';
import { characterUrl } from '@dice-jar/game-id';
import { classById } from '@/rules/data/classes';
import { Monitor } from '../ui/Monitor';

/** A heart monitor for each character of the crew. A record of an older build can lack a value of the summary. */
function Crew() {
  const { gameId = '' } = useParams();
  const crew = useRecords('c');
  if (!crew?.length) return <p>The monitors show the crew here.</p>;
  return (
    <ul className="crew">
      {crew.map(({ id, data }) => {
        const { name = '', className = '', health = 0, healthMax = 0, stress = 2, wounds = 0, woundsMax = 2 } = data;
        const dying = healthMax > 0 && wounds >= woundsMax;
        const link = (
          <Link className="crew-card__name" to={characterUrl(gameId, id)}>
            {name.trim() || 'UNNAMED'}
          </Link>
        );
        return (
          <li key={id} className="crew-card">
            <Monitor
              stress={stress}
              flat={dying}
              android={className === 'android'}
              tag={link}
              mid={classById(className)?.name.toUpperCase() ?? 'NO CLASS'}
              size="card"
            >
              <span className="crew-card__line" data-alert={dying || undefined}>
                {!healthMax ? 'NOT FINISHED' : dying ? 'DEATH SAVE' : `HEALTH ${health} · STRESS ${stress}`}
              </span>
            </Monitor>
          </li>
        );
      })}
    </ul>
  );
}

const panels: Section<null>[] = [{ id: 'vitals', title: 'Crew vitals', Body: Crew }];
export default panels;
