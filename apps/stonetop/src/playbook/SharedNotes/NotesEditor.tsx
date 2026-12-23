import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { Button, useFirestoreSync } from '@dice-jar/browser';
import { useLatest } from '@dice-jar/browser';
import { useNotesLock } from '@/lib/useNotesLock';
import { Input, Text } from '@/ui';
import type { NotesLock } from '@/model';

export interface NotesEditorProps {
  html: string;
  lock: NotesLock | undefined;
  label: string;
  onSave: (html: string) => Promise<void>;
  onClaim: (quiet?: boolean) => Promise<boolean>;
  onRefresh: () => Promise<void>;
  onRelease: (html: string) => Promise<void>;
}

interface Tool {
  id: string;
  label: string;
  glyph: string;
  glyphClass?: string;
  // Absent for one-shot actions (the divider), which get no pressed state.
  isActive?: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
}

const TOOLS: Tool[] = [
  {
    id: 'bold',
    label: 'Bold',
    glyph: 'B',
    glyphClass: 'shared-notes-glyph-bold',
    isActive: (e) => e.isActive('bold'),
    run: (e) => e.chain().focus().toggleBold().run(),
  },
  {
    id: 'italic',
    label: 'Italic',
    glyph: 'I',
    glyphClass: 'shared-notes-glyph-italic',
    isActive: (e) => e.isActive('italic'),
    run: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    id: 'underline',
    label: 'Underline',
    glyph: 'U',
    glyphClass: 'shared-notes-glyph-underline',
    isActive: (e) => e.isActive('underline'),
    run: (e) => e.chain().focus().toggleUnderline().run(),
  },
  {
    id: 'heading-2',
    label: 'Heading H2',
    glyph: 'H2',
    isActive: (e) => e.isActive('heading', { level: 2 }),
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'heading-3',
    label: 'Subheading H3',
    glyph: 'H3',
    isActive: (e) => e.isActive('heading', { level: 3 }),
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'bullet-list',
    label: 'Bulleted list',
    glyph: '•',
    isActive: (e) => e.isActive('bulletList'),
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'ordered-list',
    label: 'Numbered list 1.',
    glyph: '1.',
    isActive: (e) => e.isActive('orderedList'),
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'blockquote',
    label: 'Quote',
    glyph: '“',
    isActive: (e) => e.isActive('blockquote'),
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  { id: 'divider', label: 'Divider', glyph: '—', run: (e) => e.chain().focus().setHorizontalRule().run() },
];

// Only the formatting the toolbar offers. Everything else StarterKit would add (links, code, strike) is
// off so pasted content can't introduce marks the notes have no controls to remove.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    strike: false,
    link: false,
  }),
];

interface ToolbarProps {
  editor: Editor;
  disabled: boolean;
  controlsId: string;
}

// A single tab stop with arrow-key movement between buttons (WAI-ARIA toolbar pattern), so keyboard users
// aren't forced through nine buttons to get from the heading to the text.
const Toolbar = ({ editor, disabled, controlsId }: ToolbarProps) => {
  const [focusIndex, setFocusIndex] = useState(0);
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => TOOLS.map((tool) => tool.isActive?.(e) ?? false),
    equalityFn: (a, b) => !!b && a.every((v, i) => v === b[i]),
  });

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const last = TOOLS.length - 1;
      const next = {
        ArrowRight: focusIndex === last ? 0 : focusIndex + 1,
        ArrowLeft: focusIndex === 0 ? last : focusIndex - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      setFocusIndex(next);
      buttonsRef.current[next]?.focus();
    },
    [focusIndex],
  );

  return (
    <div className="flex wrap gap-1" role="toolbar" aria-label="Formatting" aria-controls={controlsId} onKeyDown={handleKeyDown}>
      {TOOLS.map((tool, i) => {
        const handleToolPress = () => {
          setFocusIndex(i);
          tool.run(editor);
        };
        const setButtonRef = (el: HTMLButtonElement | null) => {
          buttonsRef.current[i] = el;
        };
        return (
          <button
            key={tool.id}
            ref={setButtonRef}
            type="button"
            className="shared-notes-tool-button field-focus-visible"
            data-active={active[i] || undefined}
            tabIndex={i === focusIndex ? 0 : -1}
            aria-label={tool.label}
            aria-pressed={tool.isActive ? active[i] : undefined}
            title={tool.label}
            disabled={disabled}
            // Keep the editor's selection: without this the click blurs the editor first, which both loses
            // the selection the command should apply to and fires an unwanted blur save.
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleToolPress}
          >
            <span className={tool.glyphClass} aria-hidden="true">
              {tool.glyph}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export const NotesEditor = ({ html, lock, label, onSave, onClaim, onRefresh, onRelease }: NotesEditorProps) => {
  const editorRef = useRef<Editor | null>(null);
  const htmlRef = useLatest(html);
  const contentId = useId();
  const statusId = useId();
  const [unsaved, setUnsaved] = useState('');
  const dismissUnsaved = () => setUnsaved('');

  const { othersTyping, noteChange, noteBlur, isBusy } = useNotesLock({
    lock,
    getHtml: () => editorRef.current?.getHTML() ?? '',
    claim: onClaim,
    refresh: onRefresh,
    release: onRelease,
    save: onSave,
    onClaimRejected: (lost) => {
      const editor = editorRef.current;
      if (!editor || editor.isDestroyed) return;
      if (lost) setUnsaved(editor.getText());
      editor.commands.setContent(htmlRef.current, { emitUpdate: false });
    },
  });

  // Given at creation, so the id the toolbar's aria-controls names exists from the first paint.
  const editorProps = useMemo(
    () => ({
      attributes: {
        id: contentId,
        class: 'shared-notes-content'!,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-readonly': String(othersTyping),
        'aria-describedby': statusId,
      },
    }),
    [contentId, statusId, label, othersTyping],
  );

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: html,
    editorProps,
    onUpdate: noteChange,
    onBlur: noteBlur,
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Lock the editor while someone else types. setOptions (not setEditable) so no update event fires — an
  // update would count as a keystroke here and try to claim the lock. editorProps goes along since
  // aria-readonly has to follow the lock.
  useEffect(() => {
    editor.setOptions({ editable: !othersTyping, editorProps });
  }, [editor, othersTyping, editorProps]);

  // Apply remote content only when this tab has nothing of its own in play; a value that lands mid-edit is
  // deferred and applied once the edit settles (see useFirestoreSync).
  useFirestoreSync(
    html,
    (remote) => {
      if (editor.isDestroyed || editor.getHTML() === remote || (editor.isEmpty && remote === '')) return;
      editor.commands.setContent(remote, { emitUpdate: false });
    },
    isBusy,
  );

  return (
    <div className="shared-notes-editor col gap-2" data-locked={othersTyping || undefined}>
      <Toolbar editor={editor} disabled={othersTyping} controlsId={contentId} />
      <EditorContent editor={editor} />
      {/* Always mounted so screen readers announce the message when it appears. */}
      <div id={statusId} className="shared-notes-status" aria-live="polite">
        {othersTyping && (
          <Text as="span" size="xs" color="muted" italic>
            Someone is typing…
          </Text>
        )}
      </div>
      {!!unsaved && (
        <div role="alert" className="col gap-1">
          <Text size="xs">Your text was not saved, because someone else was typing. Copy it before you leave this page.</Text>
          <Input multiline rows={4} readOnly value={unsaved} aria-label={`Unsaved text for ${label}`} />
          <Button variant="secondary" size="sm" onPress={dismissUnsaved}>
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
};
