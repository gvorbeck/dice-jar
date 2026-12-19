import type { ReactNode } from 'react';
import { Heading } from 'react-aria-components';
import { Button } from './Button';
import { Modal } from './Modal';

/**
 * Replaces window.confirm(): a Modal that asks, with a confirm and a Cancel button. Both close it; the confirm then runs `onConfirm`.
 * The app styles `.confirm__title`, `.confirm__text`, `.confirm__actions`, `.confirm__yes` and `.confirm__no`. Mount it only while asking, or pass `open`.
 */
export const ConfirmDialog = ({
  open = true,
  title,
  children,
  confirm,
  onConfirm,
  onClose,
}: {
  open?: boolean;
  title: string;
  children: ReactNode;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}) => {
  const handleConfirm = () => {
    onClose();
    onConfirm();
  };
  return (
    <Modal open={open} onClose={onClose} role="alertdialog">
      <Heading slot="title" className="confirm__title">
        {title}
      </Heading>
      <p className="confirm__text">{children}</p>
      <div className="confirm__actions">
        <Button className="confirm__yes" onPress={handleConfirm}>
          {confirm}
        </Button>
        <Button className="confirm__no" onPress={onClose}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
};
