// The invocations of the Lightbearer.
import type { SectionProps } from '@dice-jar/app';
import { INVOCATION_INTRO, LIGHTBEARER_INVOCATIONS } from '@/rules/moves/lightbearerInvocations';
import type { Sheet } from './character';
import { Book } from './custom/Rules';
import { editFeatures } from './marks';
import { Move } from './moves';

export default function Invocations({ record, up, act }: SectionProps<Sheet>) {
  const picked = record.data.playbookFeatures?.lightbearerInvocations ?? {};
  const edit = editFeatures(up);
  const pick = (id: string) => ({
    on: !!picked[id],
    onChange: (v: boolean) => edit((f) => void ((f.lightbearerInvocations ??= {})[id] = v)),
  });
  return (
    <>
      <Book>{INVOCATION_INTRO.join('\n\n')}</Book>
      {[...LIGHTBEARER_INVOCATIONS]
        .sort((a, b) => Number(!!picked[b.id]) - Number(!!picked[a.id]))
        .map((move) => (
          <Move key={move.id} record={record} up={up} act={act} move={move} pick={pick(move.id)} />
        ))}
    </>
  );
}
