import type { PlaybookType } from '@/model';

/** The shape of each drawing, so that the title has its place before the drawing is here. */
const VIEW_BOXES: Record<PlaybookType, string> = {
  blessed: '0 0 1940 2060',
  lightbearer: '0 0 3880 3880',
  'would-be-hero': '0 0 3920 4560',
  seeker: '0 0 3920 3880',
  ranger: '0 0 4000 3880',
  marshal: '0 0 3880 3880',
  judge: '0 0 3880 3880',
  heavy: '0 0 10240 10240',
  fox: '0 0 10240 10240',
};
const FILES = import.meta.glob<string>('./playbooks/*.svg', { eager: true, query: '?url&no-inline', import: 'default' });

/** The drawing of a playbook. Each one is a file, because the drawings are large and a page shows one. */
export function PlaybookIcon({ playbook }: { playbook: PlaybookType }) {
  return (
    <svg viewBox={VIEW_BOXES[playbook]} fill="currentColor" aria-hidden="true">
      <use href={`${FILES[`./playbooks/${playbook}.svg`]}#icon`} />
    </svg>
  );
}
