import { Monitor } from '@/ui/Monitor';

/** The line and the heart monitor under the name on the Home page. */
export default function Hero() {
  return (
    <>
      <p className="hero__lede">Character sheets and crew vitals for Mothership.</p>
      <p className="dim">No accounts. Your link is your key.</p>
      <Monitor stress={4} android={false} tag="SYSTEM" size="home" />
    </>
  );
}
