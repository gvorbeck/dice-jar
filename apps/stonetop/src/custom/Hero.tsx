import { logoIcons } from '@/ui/Icon/logoIcons';

const { viewBox, paths } = logoIcons.stonetop;

/** The mark of the app and the lines of text around its name. The page draws the name itself. */
export default function Hero() {
  return (
    <>
      <svg className="hero__logo" viewBox={viewBox} fill="currentColor" aria-hidden="true" focusable="false">
        {paths}
      </svg>
      <p className="hero__about">Party Tracker</p>
      <div className="rule">
        <span />
      </div>
      <p className="hero__line">For the Stonetop TTRPG by Jeremy Strandberg</p>
    </>
  );
}
