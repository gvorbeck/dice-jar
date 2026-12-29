import type { ComponentType } from 'react';
import { ToastProvider } from '@dice-jar/browser';
import { SaveStatus } from '@/ui/SaveStatus/SaveStatus';
import { SaveStatusProvider } from '@/ui/SaveStatus/SaveStatusProvider';
import { ToastEntry } from '@/ui/Toast/Toast';

/** What a page of the old app needs around it. Steps 11 and 12 of issue 257 remove the last ones, and then this file goes. */
export const oldPage = (Page: ComponentType) => {
  const Old = () => (
    <ToastProvider Entry={ToastEntry}>
      <SaveStatusProvider>
        <Page />

        <SaveStatus />
      </SaveStatusProvider>
    </ToastProvider>
  );
  return { default: Old };
};
