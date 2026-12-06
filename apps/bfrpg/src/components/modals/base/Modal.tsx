import type { ReactNode } from 'react';
import { Heading } from 'react-aria-components';
import { Modal as BaseModal } from '@dice-jar/browser';
import { Button } from '@/components/ui';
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
      <div className="modal-header">
        <Heading slot="title" className="modal-title">
          {title}
        </Heading>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal" className="modal-close" icon="close" iconSize="lg" />
      </div>
      <div className="modal-body">{children}</div>
    </BaseModal>
  );
}
