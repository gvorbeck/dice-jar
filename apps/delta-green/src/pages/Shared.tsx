import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, useLocation } from 'react-router-dom';
import { blurOnLeave, Button, ErrorBoundary, GlobalAlerts, ToastEntry, ToastProvider } from '@dice-jar/browser';
import { LiveSheet } from '@/LiveSheet';
import { decodeSheet } from '@/model/live';
import { Notice } from './Page';

function Crashed() {
  const { hash } = useLocation();
  // The app is not running beside a sheet link, so a link to Home loads it.
  useEffect(() => {
    if (!hash) location.reload();
  }, [hash]);
  return (
    <Notice page="Error" title="SOMETHING WENT WRONG">
      <p className="warn" role="alert">
        This page hit an error. The link still holds your sheet.
      </p>
      <div className="row">
        <Button onPress={() => location.reload()}>Reload</Button>
        <Link className="btn" to="/">
          Home
        </Link>
      </div>
    </Notice>
  );
}

/** Shows the sheet of an old `/#sheet=` link: kept in the URL, with no game and no database. False: the link holds no sheet. */
export function startShared(hash: string): boolean {
  const sheet = decodeSheet(hash);
  if (!sheet) return false;
  blurOnLeave();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <ToastProvider Entry={ToastEntry}>
          <GlobalAlerts app="delta-green" />
          <ErrorBoundary fallback={<Crashed />}>
            <LiveSheet c={sheet.c} init={sheet.l} />
          </ErrorBoundary>
        </ToastProvider>
      </BrowserRouter>
    </StrictMode>,
  );
  return true;
}
