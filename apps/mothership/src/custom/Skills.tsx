import type { SectionProps } from '@dice-jar/app';
import { allSkills, type Character } from '@/model/character';
import { skillBonus } from '@/rules';
import { skillByName } from '@/rules/data/skills';

/** Each skill sits under the first owned skill it needs. */
export function Skills({ record }: SectionProps<Character>) {
  const owned = allSkills(record);
  const parent = (name: string) => skillByName(name)?.from.find((f) => owned.includes(f));
  const branch = (under?: string) => (
    <ul className="skills">
      {owned
        .filter((name) => parent(name) === under)
        .map((name) => (
          <li key={name}>
            <div className="skill" data-rank={skillByName(name)?.rank}>
              {name} <span className="live">+{skillBonus(name)}</span>
            </div>
            {owned.some((o) => parent(o) === name) && branch(name)}
          </li>
        ))}
    </ul>
  );
  return owned.length ? branch() : <p>No skills.</p>;
}
