import type { ReactNode } from 'react';
import { Dialog, Modal as AriaModal, ModalOverlay } from 'react-aria-components';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** A confirm asks for an answer, so it is an alertdialog; anything else is a plain dialog. */
  role?: 'dialog' | 'alertdialog';
  /** Names the dialog. Leave it out when the content has a `<Heading slot="title">`, which names it. */
  'aria-labelledby'?: string;
  /** Becomes `data-size` on the panel, for the app's CSS to size by. */
  size?: string;
  /** Added to the panel's classes. */
  className?: string;
}

/**
 * A modal with no CSS. The app styles `.modal` (the backdrop), `.modal__panel` and `.modal__dialog`, and the look stays its own.
 * React Aria supplies the focus trap, Escape and outside-click dismissal, scroll lock and focus return.
 */
export const Modal = ({ open, onClose, children, role = 'dialog', 'aria-labelledby': labelledBy, size, className }: ModalProps) => {
  const handleOpenChange = (next: boolean) => {
    if (!next) onClose();
  };
  return (
    <ModalOverlay isOpen={open} onOpenChange={handleOpenChange} isDismissable className="modal">
      <AriaModal className={className ? `modal__panel ${className}` : 'modal__panel'} data-size={size}>
        <Dialog role={role} {...(labelledBy && { 'aria-labelledby': labelledBy })} className="modal__dialog">
          {children}
        </Dialog>
      </AriaModal>
    </ModalOverlay>
  );
};
