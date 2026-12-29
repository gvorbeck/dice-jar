import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { IconButton } from './IconButton';

/** Short texts in one box. Enter, a comma or a press elsewhere adds the typed one, and Backspace takes the last one. The app can suggest some. */
export function TagInput({
  label,
  value,
  onChange,
  placeholder,
  suggestions = [],
}: {
  label: string;
  value: readonly string[];
  onChange: (tags: string[]) => void;
  placeholder: string;
  suggestions?: readonly string[];
}) {
  const id = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const left = suggestions.filter((s) => !value.includes(s));
  const shown = open ? left.filter((s) => s.toLowerCase().includes(text.trim().toLowerCase())) : [];
  const show = (next: boolean) => {
    setOpen(next);
    setAt(-1);
  };
  const add = (tag: string) => {
    const typed = tag.trim();
    if (typed && !value.includes(typed)) onChange([...value, typed]);
    setText('');
    show(false);
  };
  const handleText = (next: string) => {
    setText(next);
    show(true);
  };
  const handlePick = (e: PointerEvent, tag: string) => {
    e.preventDefault(); // the box keeps the focus
    add(tag);
  };
  const move = (by: number) => {
    setOpen(true);
    setAt((i) => Math.max(-1, Math.min(i + by, shown.length - 1)));
  };
  const handleKey = (e: KeyboardEvent) => {
    if (e.key === 'Backspace' && !text) onChange(value.slice(0, -1));
    if (e.key === 'Escape' && (shown.length || text)) {
      e.stopPropagation(); // the first Escape is for the list or the text, not for the dialog around them
      if (!shown.length) setText('');
      show(false);
    }
    const act = {
      Enter: () => add(shown[at] ?? text),
      ',': () => add(shown[at] ?? text),
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
    }[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
  return (
    <div className="field tags-field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="tags-field__row">
        <div className="tags-field__box">
          {value.map((tag) => (
            <span key={tag} className="tags-field__tag">
              {tag}
              <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>
                ×
              </button>
            </span>
          ))}
          <input
            id={id}
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={shown.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={at < 0 ? undefined : `${id}-${at}`}
            placeholder={value.length ? '' : placeholder}
            value={text}
            onChange={(e) => handleText(e.target.value)}
            onKeyDown={handleKey}
            onFocus={() => show(true)}
            onBlur={() => add(text)}
          />
        </div>
        {suggestions.length > 0 && (
          <IconButton
            icon="dice"
            label={`Random ${label.toLowerCase().replace(/s$/, '')}`}
            className="btn--quiet"
            disabled={!left.length}
            onPress={() => add(left[Math.floor(Math.random() * left.length)]!)}
          />
        )}
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label={`Suggested ${label.toLowerCase()}`}
          className="tags-field__list"
          hidden={!shown.length}
        >
          {shown.map((s, i) => (
            <div key={s} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => handlePick(e, s)}>
              {s}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
