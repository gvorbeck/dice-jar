import { Suspense, useDeferredValue, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Loading } from '@dice-jar/browser';
import { Block } from './Block';
import type { Section, SectionProps } from './types';
import { StepMark } from './StepMark';
import { StepNav } from './StepNav';

const tabOf = <R,>(s: Section<R>) => s.tab ?? s.title;

/** The links and the sections of a creator (with `label` "Creation steps") or of a sheet. CSS shows every section, or the open ones only. */
export function Sections<R>({
  sections,
  label,
  creator,
  props,
}: {
  sections: Section<R>[];
  label: string;
  creator?: boolean;
  props: SectionProps<R>;
}) {
  const { hash, key } = useLocation(); // the hash holds the open section, so Back and reload work. After "&" comes what is open in it.
  const navigate = useNavigate();
  const shown = sections.filter((s) => !s.when || s.when(props.record));
  // One link for each tab: the first section of the tab.
  const links = shown.filter((s) => tabOf(s) !== false && s === shown.find((x) => tabOf(x) === tabOf(s)));
  const target = shown.find((s) => s.id === hash.slice(1).split('&')[0]);
  const at = Math.max(0, target ? links.findIndex((s) => tabOf(s) === tabOf(target)) : 0);
  const current = links[at] && tabOf(links[at]);
  const next = links[at + 1];
  const isOpen = (tab: string | false) => shown.some((s) => tabOf(s) === tab && s.missing?.(props.record));
  const open = (id: string) => void navigate(`#${id}`, { replace: `#${id}` === hash });
  useEffect(() => document.getElementById(`section-${hash.slice(1)}`)?.focus(), [hash, key]); // key: the same link again
  return (
    <>
      <StepNav
        label={label}
        steps={links.map((s) => String(tabOf(s)))}
        step={at}
        onStep={(i) => open(links[i]!.id)}
        mark={creator && ((i) => <StepMark open={isOpen(tabOf(links[i]!))} />)}
      />
      <div className="sections">
        {shown.map((s) => (
          <Part key={s.id} section={s} sheet={!creator} current={tabOf(s) === false || tabOf(s) === current} props={props} />
        ))}
      </div>
      {creator && next && (
        <Button className="steps__next" onPress={() => open(next.id)}>
          Next: {tabOf(next)}
        </Button>
      )}
    </>
  );
}

/**
 * One section. A hidden one draws a change after the others, so that a long sheet does not hold up each key. A section in sight never
 * waits, and nor does one that had the focus (a wider window can show it later): a field that gets its text late loses the cursor's place.
 */
function Part<R>({ section, current, sheet, props }: { section: Section<R>; current: boolean; sheet: boolean; props: SectionProps<R> }) {
  const { id, title, source, ask, fold, Body } = section;
  const [used, setUsed] = useState(false);
  const [shown, setShown] = useState(true);
  useLayoutEffect(() => setShown(!!document.getElementById(`section-${id}`)?.getClientRects().length), [id, current]);
  useEffect(() => {
    const section = document.getElementById(`section-${id}`)?.parentElement;
    const handleFocus = () => setUsed(true);
    section?.addEventListener('focusin', handleFocus, { once: true });
    return () => section?.removeEventListener('focusin', handleFocus);
  }, [id]);
  const late = useDeferredValue(props);
  const { record, field, up, act } = current || shown || used ? props : late;
  const body = useMemo(() => <Body record={record} field={field} up={up} act={act} />, [Body, record, field, up, act]);
  const missing = sheet && section.missing?.(props.record);
  const [folded, setFolded] = useState(false);
  const [done, setDone] = useState(false);
  // The first time that nothing is missing, the section shows only what the player picked.
  if (!done && !missing && fold === 'picks' && sheet) {
    setDone(true);
    setFolded(true);
  }
  return (
    <Block
      id={id}
      title={title}
      source={source}
      current={current}
      missing={missing}
      ask={typeof ask === 'function' ? ask(props.record) : ask}
      folded={!missing && folded && fold}
      onFold={sheet && !missing && !!fold && (() => setFolded(!folded))}
    >
      <Suspense fallback={<Loading />}>{body}</Suspense>
    </Block>
  );
}
