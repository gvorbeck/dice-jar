import type { ReactNode } from 'react';
import { Fold } from './Fold';
import { Icon, type IconName } from './Icon';

const INLINE_RE =
  /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|◊|◈|◻|:(?:spring|summer|autumn|winter): |\\\n|on a 10\+|on a 7[-–]9|on a 6[-–]|either way)/i;
const AUTO_BOLD_RE = /^(on a 10\+|on a 7[-–]9|on a 6[-–]|either way)$/i;

const inline = (chunk: string, key: number): ReactNode => {
  if (chunk === '◊' || chunk === '◈')
    return (
      <Icon
        key={key}
        name={chunk === '◊' ? 'empty-provisions' : 'filled-provisions'}
        size="small"
        aria-label="provisions"
        className="weight-mark"
      />
    );
  if (chunk === '◻') return <span key={key} className="check-mark" aria-label="checkbox" role="img" />;
  if (chunk === '\\\n') return <br key={key} />;
  if (/^:\w+: $/.test(chunk)) return <Icon key={key} name={chunk.slice(1, -2) as IconName} size="small" />;
  if (/^\*{3}[^*]+\*{3}$/.test(chunk))
    return (
      <strong key={key}>
        <em>{chunk.slice(3, -3)}</em>
      </strong>
    );
  if (/^\*{2}[^*]+\*{2}$/.test(chunk)) return <strong key={key}>{chunk.slice(2, -2)}</strong>;
  if (/^\*[^*]+\*$/.test(chunk)) return <em key={key}>{chunk.slice(1, -1)}</em>;
  return AUTO_BOLD_RE.test(chunk) ? <strong key={key}>{chunk}</strong> : chunk;
};

/** One line of the book with its marks: bold, italic, the diamonds of a load and the boxes. A result such as "on a 10+" is bold without a mark. */
export const parseInlineMarkdown = (text: string): ReactNode[] => text.split(INLINE_RE).filter(Boolean).map(inline);

const cellsOf = (line: string) =>
  line
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split('|')
    .map((cell) => cell.trim());

/** `| --- | ---: |` puts the last column at the right. A row with an empty last cell there is the title of the rows after it. */
function table([head = '', rule = '', ...body]: string[], key: number) {
  const headers = cellsOf(head);
  const end = /-:\s*\|?\s*$/.test(rule);
  return (
    <table key={key} className="book__table" data-end={end || undefined}>
      {headers.some(Boolean) && (
        <thead>
          <tr>
            {headers.map((cell, i) => (
              <th key={i}>{parseInlineMarkdown(cell)}</th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {body.map(cellsOf).map((cells, row) =>
          end && !cells[1] ? (
            <tr key={row} data-group>
              <td colSpan={headers.length}>{cells[0]}</td>
            </tr>
          ) : (
            <tr key={row}>
              {/* A row with too few or too many cells stays as wide as the header. */}
              {headers.map((_, i) => (
                <td key={i}>{parseInlineMarkdown(cells[i] ?? '')}</td>
              ))}
            </tr>
          ),
        )}
      </tbody>
    </table>
  );
}

/** The kinds of a line. A run of lines of one kind is one block. `of` gets the lines without their marks. */
const RUNS: readonly { mark: RegExp; of: (lines: string[], key: number) => ReactNode }[] = [
  { mark: /^#{3} /, of: (lines, key) => lines.map((x, i) => <h3 key={`${key}-${i}`}>{titleOf(x)}</h3>) },
  { mark: /^#{4} /, of: (lines, key) => lines.map((x, i) => <h4 key={`${key}-${i}`}>{titleOf(x)}</h4>) },
  {
    mark: /^- /,
    of: (lines, key) => (
      <ul key={key} className="list">
        {items(lines)}
      </ul>
    ),
  },
  {
    mark: /^\.{3} /,
    of: (lines, key) => (
      <ul key={key} className="list" data-look="ellipses">
        {items(lines)}
      </ul>
    ),
  },
  {
    mark: /^> /,
    of: (lines, key) => (
      <p key={key} className="book__aside">
        {parseInlineMarkdown(lines.join('\n'))}
      </p>
    ),
  },
];
const items = (lines: string[]) =>
  lines.map((x, i) => (
    <li key={i}>
      <span>{parseInlineMarkdown(x)}</span>
    </li>
  ));
const titleOf = (line: string) => {
  const [, title = '', aside] = /^(.*?)(?: (\(optional\)))?$/.exec(line)!;
  return (
    <>
      {parseInlineMarkdown(title)}
      {aside && (
        <>
          {' '}
          <small>{aside}</small>
        </>
      )}
    </>
  );
};

/** `:::name title` to `:::` is a frame around blocks: `loose`, `grid`, `callout`, `framed` (a table), or `fold`, which opens on a press. */
const FRAME = /^:::(\w+) ?(.*)$/;
const frame = (open: string, body: ReactNode[], key: number) => {
  const [, name, title = ''] = FRAME.exec(open)!;
  if (name === 'fold')
    return (
      <Fold key={key} label={title}>
        <div className="book__frame" data-look={name}>
          {body}
        </div>
      </Fold>
    );
  return (
    <div key={key} className="book__frame" data-look={name}>
      {title && <h3>{title}</h3>}
      {body}
    </div>
  );
};

/**
 * Blocks of the book. An empty line stands between two blocks. Without one, the two stand close together.
 *
 *     ### and #### Title      - and ... items      > a remark      | a | table |      ---
 *     1. A numbered step, and its other lines with 3 spaces before them.
 */
export function parseMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.trim().split('\n');
  const out: ReactNode[] = [];
  let close: ReactNode[] = [];
  let at = 0;
  const take = (is: (line: string) => boolean) => {
    const from = at;
    while (at < lines.length && is(lines[at]!)) at++;
    return lines.slice(from, at);
  };
  const add = (node: ReactNode) => close.push(node);
  const end = () => {
    if (close.length) out.push(close.length > 1 ? <div key={`close-${at}`}>{close}</div> : close[0]);
    close = [];
  };
  const isTable = (i: number) => lines[i]!.includes('|') && /^[\s:|-]*-[\s:|-]*$/.test(lines[i + 1] ?? '') && lines[i + 1]!.includes('|');
  const isText = (i: number) =>
    !!lines[i]!.trim() &&
    !/^(1\. |-{3,}$)/.test(lines[i]!) &&
    !FRAME.test(lines[i]!) &&
    !isTable(i) &&
    !RUNS.some((r) => r.mark.test(lines[i]!));
  while (at < lines.length) {
    const line = lines[at]!;
    const key = at;
    const run = RUNS.find((r) => r.mark.test(line));
    if (!line.trim()) {
      end();
      at++;
    } else if (/^-{3,}$/.test(line)) {
      add(<hr key={key} />);
      at++;
    } else if (FRAME.test(line)) {
      at++;
      add(frame(line, parseMarkdown(take((l) => l !== ':::').join('\n')), key));
      at++;
    } else if (line.startsWith('1. ')) {
      const steps = take((l) => !l || /^(1\. | {3})/.test(l))
        .join('\n')
        .split(/^1\. /m)
        .slice(1);
      add(
        <ol key={key} className="list">
          {steps.map((x, i) => (
            <li key={i}>{parseMarkdown(x.replace(/^ {3}/gm, ''))}</li>
          ))}
        </ol>,
      );
      if (!lines[at - 1]) end(); // the empty line after the last step
    } else if (isTable(at))
      add(
        table(
          take((l) => l.includes('|')),
          key,
        ),
      );
    else if (run)
      add(
        run.of(
          take((l) => run.mark.test(l)).map((l) => l.replace(run.mark, '')),
          key,
        ),
      );
    else {
      at++;
      while (at < lines.length && isText(at)) at++;
      add(<p key={key}>{parseInlineMarkdown(lines.slice(key, at).join('\n'))}</p>);
    }
  }
  end();
  return out;
}
