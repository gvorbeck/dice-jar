import { Link } from 'react-router-dom';
import { ErrorBoundary as Boundary, Button } from '@dice-jar/browser';
import type { ReactNode } from 'react';
import { Notice } from './pages/Page';

/** Catches a crash while rendering, so the visitor gets a way out instead of a blank page. Keyed by path in App, so navigating resets it. */
export const ErrorBoundary = ({ children }: { children: ReactNode }) => (
  <Boundary
    fallback={
      <Notice page="Error" title="Something went wrong">
        <p className="warn" role="alert">
          This page hit an error. Your saved work is not affected.
        </p>
        <div className="row">
          <Button variant="ghost" onPress={() => location.reload()}>
            Reload
          </Button>
          <Link className="btn" data-variant="ghost" to="/">
            Home
          </Link>
        </div>
      </Notice>
    }
  >
    {children}
  </Boundary>
);
