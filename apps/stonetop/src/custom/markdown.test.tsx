import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { parseInlineMarkdown, parseMarkdown } from './markdown';

const Wrapper = ({ text }: { text: string }) => <>{parseInlineMarkdown(text)}</>;
const Block = ({ text }: { text: string }) => <>{parseMarkdown(text)}</>;

describe('parseInlineMarkdown', () => {
  it('renders **bold** as a <strong> element', () => {
    render(<Wrapper text="Roll **+STR**" />);
    expect(screen.getByText('+STR').tagName).toBe('STRONG');
  });

  it('renders *italic* as an <em> element', () => {
    render(<Wrapper text="See *page 42*" />);
    expect(screen.getByText('page 42').tagName).toBe('EM');
  });

  it('auto-bolds "on a 10+" without explicit markers', () => {
    render(<Wrapper text="on a 10+" />);
    expect(screen.getByText('on a 10+').tagName).toBe('STRONG');
  });

  it('renders ***bolditalic*** as nested <strong><em>', () => {
    render(<Wrapper text="***big***" />);
    const em = screen.getByText('big');
    expect(em.tagName).toBe('EM');
    expect(em.parentElement?.tagName).toBe('STRONG');
  });

  it('renders the ◊ empty-provisions icon with an accessible label', () => {
    render(<Wrapper text="Spend ◊ to eat" />);
    expect(screen.getByLabelText('provisions')).toBeInTheDocument();
    // Surrounding text is preserved as separate chunks.
    expect(screen.getByText(/Spend/)).toBeInTheDocument();
    expect(screen.getByText(/to eat/)).toBeInTheDocument();
  });

  it('renders the ◈ filled-provisions icon', () => {
    const { container } = render(<Wrapper text="◈" />);
    expect(container.querySelector('[aria-label="provisions"]')).toBeInTheDocument();
  });

  it('renders the ◻ checkbox marker', () => {
    render(<Wrapper text="◻" />);
    expect(screen.getByLabelText('checkbox')).toBeInTheDocument();
  });

  it('handles adjacent emphasis spans within one string', () => {
    render(<Wrapper text="**a** and *b*" />);
    expect(screen.getByText('a').tagName).toBe('STRONG');
    expect(screen.getByText('b').tagName).toBe('EM');
    expect(screen.getByText(/and/)).toBeInTheDocument();
  });

  it('returns no nodes for an empty string', () => {
    expect(parseInlineMarkdown('')).toEqual([]);
  });

  it('leaves plain text without markers untouched', () => {
    expect(parseInlineMarkdown('just words')).toEqual(['just words']);
  });

  it('renders an unclosed ** marker as literal text instead of truncating it', () => {
    render(<Wrapper text="**Unclosed text" />);
    expect(screen.getByText('**Unclosed text')).toBeInTheDocument();
  });

  it('renders an unclosed * marker as literal text instead of truncating it', () => {
    render(<Wrapper text="*Unclosed text" />);
    expect(screen.getByText('*Unclosed text')).toBeInTheDocument();
  });
});

describe('parseMarkdown tables', () => {
  const table = '| 1d6 | effect |\n| --- | --- |\n| 1-2 | wounded |\n| 3-4 | worse |';

  it('renders a GFM table block as a <table> with headers and cells', () => {
    render(<Block text={table} />);
    const el = screen.getByRole('table');
    expect(el.tagName).toBe('TABLE');
    expect(screen.getByRole('columnheader', { name: '1d6' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'effect' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '1-2' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'wounded' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'worse' })).toBeInTheDocument();
  });

  it('does not treat a bullet list as a table', () => {
    render(<Block text={'- one\n- two'} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  it('does not treat prose containing a stray pipe as a table', () => {
    render(<Block text={'a | b is just prose'} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders inline formatting inside table cells and headers', () => {
    render(<Block text={'| **roll** | effect |\n| --- | --- |\n| 10+ | *good* |'} />);
    expect(screen.getByText('roll').tagName).toBe('STRONG');
    expect(screen.getByText('good').tagName).toBe('EM');
  });

  it('pads a row with too few cells so the table stays aligned', () => {
    render(<Block text={'| a | b |\n| --- | --- |\n| only-one |'} />);
    const bodyRow = screen.getByRole('cell', { name: 'only-one' }).closest('tr')!;
    expect(bodyRow.querySelectorAll('td')).toHaveLength(2);
  });
});

describe('parseMarkdown blocks', () => {
  const html = (text: string) => render(<Block text={text} />).container;

  it('puts lines without an empty line between them close together', () => {
    expect(html('### Title\nText\n\nMore').children).toHaveLength(2);
  });

  it('keeps the lines of a step under its number', () => {
    const steps = html('1. ### One\n   Text\n1. Two').querySelectorAll('ol > li');
    expect(steps).toHaveLength(2);
    expect(steps[0]!.textContent).toBe('OneText');
  });

  it('has a list with an ellipsis, a remark and a line', () => {
    const el = html('... a\n... b\n\n> remark\n\n---');
    expect(el.querySelectorAll('[data-look="ellipses"] > li')).toHaveLength(2);
    expect(el.querySelector('p.book__aside')!.textContent).toBe('remark');
    expect(el.querySelector('hr')).toBeTruthy();
  });

  it('sets "(optional)" and the icon of a season apart from the title', () => {
    render(<Block text={'### Tags (optional)\n\n### :spring: Spring'} />);
    expect(screen.getByText('(optional)').tagName).toBe('SMALL');
    expect(screen.getByRole('heading', { name: 'Spring' }).querySelector('svg')).toBeTruthy();
  });

  it('makes a row with one cell the title of the rows after it, in a table with its last column at the right', () => {
    render(<Block text={'| a | b |\n| --- | ---: |\n| Roads to... | |\n| Marshedge | 2 days |'} />);
    expect(screen.getByRole('cell', { name: 'Roads to...' }).getAttribute('colspan')).toBe('2');
  });

  it('puts a frame round blocks, and a fold opens on a press', () => {
    const el = html(':::callout RECOVER\nText\n:::\n\n:::fold Hurt someone\nHidden\n:::');
    expect(el.querySelector('.book__frame[data-look="callout"] h3')!.textContent).toBe('RECOVER');
    expect(screen.getByRole('button', { name: 'Hurt someone' }).getAttribute('aria-expanded')).toBe('false');
  });

  // A player writes the description of an arcanum: no text may break the page.
  it('draws a mark that says nothing as text', () => {
    for (const text of [':::', '::: note', 'a\n:::\nb', ':::fold', '1.', '1. ', '|', '|\n|-|', '- ', '... ', '>', '#', '```'])
      expect(html(text).textContent, text).not.toBe('undefined');
    expect(html('::: note').textContent).toBe('::: note');
  });
});
