import { Monitor } from '@/ui/Monitor';
import { Page } from './Page';

export default function Home() {
  return (
    <Page narrow status="NO ACCOUNTS. YOUR LINK IS YOUR KEY.">
      <div className="hero">
        <h1 className="hero__title">FLATLINE</h1>
        <p className="hero__lede">Character sheets and crew vitals for Mothership.</p>
      </div>
      <Monitor stress={4} tag="SYSTEM" size="home" />
    </Page>
  );
}
