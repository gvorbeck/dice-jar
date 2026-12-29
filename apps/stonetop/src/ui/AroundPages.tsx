import type { ReactNode } from 'react';
import { ToastProvider } from '@dice-jar/browser';
import { SaveStatus } from '@/ui/SaveStatus/SaveStatus';
import { SaveStatusProvider } from '@/ui/SaveStatus/SaveStatusProvider';
import { ToastEntry } from '@/ui/Toast/Toast';

/** What the old pages need. It stays when a page goes, so a save that fails after that still says so. It goes with the last old page (step 12 of issue 257). */
export const AroundPages = ({ children }: { children: ReactNode }) => (
  <ToastProvider Entry={ToastEntry}>
    <SaveStatusProvider>
      {children}
      <SaveStatus />
    </SaveStatusProvider>
  </ToastProvider>
);
