import { useEffect } from 'react';
import { CHECKOUT_URL } from '@dice-jar/supporter/links';
import { APPS, host } from './apps';
import { HeroArt, InkDefs, PageArt } from './Art';
import { Footer } from './Footer';

export const App = () => {
  // React draws the page after load, so the browser finds no element for a link such as /#premium; scroll to it once it exists.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <>
      <InkDefs />
      <main id="main">
        <div className="stage">
          <HeroArt />
          <header className="hero wrap">
            <div className="hero-text">
              <p className="eyebrow">Tabletop RPG tools</p>
              <h1 className="wordmark">Dice Jar</h1>
              <p className="lede">Character creators and party trackers for tabletop roleplaying games. Many worlds, one shelf.</p>
            </div>
            <img
              className="hero-mark"
              src="/logo-560.webp"
              srcSet="/logo-560.webp 560w, /logo-1120.webp 1120w"
              sizes="(min-width: 60rem) 28rem, 80vw"
              width="560"
              height="560"
              alt=""
            />
          </header>
        </div>

        <div className="lower">
          <PageArt />
          <section className="wrap" aria-labelledby="apps-heading">
            <h2 id="apps-heading" className="eyebrow">
              The apps
            </h2>
            <ul className="cards">
              {APPS.map((app) => (
                <li key={app.name} className="card" data-look={app.look ?? 'soon'}>
                  <p className="eyebrow">{app.game}</p>
                  <h3>{app.url ? <a href={app.url}>{app.name}</a> : app.name}</h3>
                  <p>{app.blurb}</p>
                  <p className="card-meta">{app.url ? host(app.url) : 'Coming soon'}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="premium" className="premium wrap" aria-labelledby="premium-heading">
            <h2 id="premium-heading" className="eyebrow">
              Premium
            </h2>
            <p>
              Every app is free. A supporter subscription costs $3 a month and turns on premium for one game in each app, for everyone at
              its table. Premium is on in <a href="https://glyph.quest/">Glyph Quest</a>, <a href="https://hearthfire.camp/">Hearthfire</a>,{' '}
              <a href="https://corpseroll.dicejar.games/">Corpseroll</a> and <a href="https://flatline.dicejar.games/">Flatline</a>. Premium
              gives:
            </p>
            <ul>
              <li>Game backups: save the game to a file, and bring it back from that file.</li>
              <li>Printable character sheets.</li>
              <li>The whole roll log, not only the newest 50 rolls.</li>
              <li>More than 5 characters in a game.</li>
              <li>A password for the game, so only your players can see it.</li>
              <li>In Glyph Quest, a Discord bot, and rolls posted to a Discord channel.</li>
            </ul>
            <p>
              <a className="premium__cta" href={CHECKOUT_URL} target="_blank" rel="noopener noreferrer">
                Become a supporter
              </a>
            </p>
          </section>

          <section className="about wrap" aria-labelledby="about-heading">
            <h2 id="about-heading" className="eyebrow">
              About
            </h2>
            <p>
              Each app is made for one game, follows that game&apos;s own rules, and lives at its own address. They share their code in one{' '}
              <a href="https://github.com/gvorbeck/dice-jar">open-source repository</a>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
};
