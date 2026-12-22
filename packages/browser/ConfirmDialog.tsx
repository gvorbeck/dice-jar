import { useState, type ReactNode } from 'react';
import { Heading } from 'react-aria-components';
import { Button } from './Button';
import { Field } from './Field';
import { Modal } from './Modal';

type AskingProps = {
  title: string;
  children: ReactNode;
  confirm: string;
  typed?: string | undefined;
  keepOpen?: boolean | undefined;
  pending?: boolean | undefined;
  onConfirm: () => void;
  onClose: () => void;
};

// Its own part, so the typed text goes when the Modal unmounts it on close.
const Asking = ({ title, children, confirm, typed, keepOpen, pending, onConfirm, onClose }: AskingProps) => {
  const [text, setText] = useState('');
  const matches = typed === undefined || text.trim().toUpperCase() === typed.toUpperCase();
  const handleConfirm = () => {
    if (!keepOpen) onClose();
    onConfirm();
  };
  return (
    <>
      <Heading slot="title" className="confirm__title">
        {title}
      </Heading>
      <p className="confirm__text">{children}</p>
      {typed !== undefined && <Field className="confirm__typed" label={`Type ${typed} to confirm`} value={text} onChange={setText} />}
      <div className="confirm__actions">
        <Button className="confirm__yes" disabled={!matches || !!pending} onPress={handleConfirm}>
          {confirm}
        </Button>
        <Button className="confirm__no" disabled={!!pending} onPress={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
};

/**
 * Replaces window.confirm(): a Modal that asks, with a confirm and a Cancel button. Both close it; the confirm then runs `onConfirm`.
 * For an action that can fail or take time, set `keepOpen` (confirm does not close it; you do, when the action works) and `pending` (both buttons and Escape are off meanwhile).
 * With `typed`, the player types that word first (any case) or the confirm button stays off. Use it for what cannot be undone.
 * The app styles `.confirm__title`, `.confirm__text`, `.confirm__typed`, `.confirm__actions`, `.confirm__yes` and `.confirm__no`. Mount it only while asking, or pass `open`.
 */
export const ConfirmDialog = ({
  open = true,
  title,
  children,
  confirm,
  typed,
  keepOpen,
  pending,
  onConfirm,
  onClose,
}: AskingProps & {
  open?: boolean;
}) => {
  // Escape and a click outside also close it, so they wait while the action runs.
  const handleDismiss = () => {
    if (!pending) onClose();
  };
  return (
    <Modal open={open} onClose={handleDismiss} role="alertdialog">
      <Asking title={title} confirm={confirm} typed={typed} keepOpen={keepOpen} pending={pending} onConfirm={onConfirm} onClose={onClose}>
        {children}
      </Asking>
    </Modal>
  );
};
