import type { ReactNode } from 'react';
import { Heading } from 'react-aria-components';
import { Modal as BaseModal, Button } from '@dice-jar/browser';
import { Icon } from '@/components/ui/core/display/Icon';
import './Modal.css';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

// The shared Modal supplies the dialog; this adds bfrpg's titled header with a close button, and its body.
export default function Modal({ isOpen, onClose, title, children, size = 'md' }: ModalProps) {
  return (
    <BaseModal open={isOpen} onClose={onClose} size={size}>
      <div className="modal__header">
        <Heading slot="title" className="modal__title">
          {title}
        </Heading>
        <Button
          variant="ghost"
          size="sm"
          onPress={onClose}
          aria-label="Close modal"
          className="modal__close"
          icon={<Icon name="close" size="lg" />}
        />
      </div>
      <div className="modal__body">{children}</div>
    </BaseModal>
  );
}
