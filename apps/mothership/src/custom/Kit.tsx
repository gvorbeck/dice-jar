import { pad } from '@dice-jar/pad';
import { Button } from '@dice-jar/browser';
import { Facts, type SectionProps } from '@dice-jar/app';
import { damage, takeStimpak } from '@/lib/actions';
import type { Character } from '@/model/character';
import { armorPoints, damageReduction, isArmor, weaponsIn } from '@/rules';
import { PATCHES } from '@/rules/data/patches';
import { TRINKETS } from '@/rules/data/trinkets';
import { Icon } from './Icon';
import { AtTerminal } from './Terminal';

/** Tiles with an icon for each thing in use, so the markup belongs to the game. */
export function Kit({ record: c, act }: SectionProps<Character>) {
  const weapons = weaponsIn(c.gear);
  const dr = damageReduction(c.gear);
  const armor = c.gear.find(isArmor);
  const other = c.gear.filter((item) => item !== armor && !weapons.some((w) => w.item === item));
  return (
    <>
      <div className="kit">
        {weapons.map((w) => (
          <Button key={w.item} className="kit__tile" onPress={() => act(damage(w))}>
            <Icon name={w.dmg === '1d5' ? 'knife' : 'rifle'} size={64} />
            {w.name} <span className="live">{w.dmg}</span>
          </Button>
        ))}
        {armor && (
          <div className="kit__tile">
            <Icon name="armor" size={60} />
            {armor.replace(/ \(AP \d+\)/, '')}{' '}
            <span className="live">
              AP {armorPoints(c.gear)}
              {dr > 0 && ` · DR ${dr}`}
            </span>
          </div>
        )}
        {c.stimpaks > 0 && (
          <Button className="kit__tile" onPress={() => act(takeStimpak(c))}>
            <Icon name="stimpak" size={64} />
            Stimpak <span className="live">x{c.stimpaks}</span>
          </Button>
        )}
      </div>
      {other.length > 0 && (
        <ul className="kit__other">
          {other.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
      <p className="dim">
        Type ADD or DROP <AtTerminal /> to change the kit. ADD STIMPAK 2 adds Stimpaks.
      </p>
      <Facts
        rows={[
          { label: 'Items', value: c.gear.length + (c.stimpaks > 0 ? 1 : 0) },
          { label: 'Trinket', value: TRINKETS[c.trinket] ?? '--' },
          { label: 'Patch', value: PATCHES[c.patch] ?? '--' },
          { label: 'Credits', value: pad(Math.max(0, c.credits), 6) },
        ]}
      />
    </>
  );
}
