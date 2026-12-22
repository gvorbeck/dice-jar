import { Footer } from './Footer';

export const Terms = () => (
  <>
    <main id="main" className="legal wrap">
      <p className="eyebrow">
        <a href="/">Dice Jar</a>
      </p>
      <h1 className="legal__title">Terms</h1>
      <p>Updated 16 December 2026.</p>
      <p>
        These terms cover dicejar.games and every Dice Jar app: YOURCODENA.ME, Hearthfire, Codex.Quest, Glyph Quest, Corpseroll and
        Flatline. J. Garrett Vorbeck makes them. What the apps store is on the <a href="/privacy">privacy page</a>.
      </p>

      <h2 className="eyebrow">The apps</h2>
      <ul>
        <li>Every app is free to use. A subscription adds premium features. It never takes a free feature away from a game.</li>
        <li>The apps come as they are, with no warranty. Keep your own copy of anything you cannot lose.</li>
        <li>You are responsible for what you type into a game, and for who you share its link with.</li>
        <li>An app, or a feature of an app, can change or stop.</li>
      </ul>

      <h2 className="eyebrow">Supporter subscription</h2>
      <ul>
        <li>
          <a href="https://polar.sh">Polar</a> sells the subscription as the legal seller, under the{' '}
          <a href="https://polar.sh/legal/terms">Polar terms</a>. Polar charges you, sends the receipts and handles taxes.
        </li>
        <li>
          Polar emails you a supporter code. Type the code into a game&apos;s premium section to turn premium on for everyone in that game.
          One code works for one game in each app at a time. Revoke it in that game to move it to another game in the same app.
        </li>
        <li>
          Premium gives game backups (save the game to a file, and bring it back from that file), printable character sheets, the whole roll
          log, more than 5 characters in a game and a password for the game. A free game that already has more than 5 keeps them.
        </li>
        <li>Premium is on in Glyph Quest, Hearthfire, Corpseroll and Flatline. Other apps can join later.</li>
        <li>
          When the subscription ends, premium turns off for the game. The game and its characters stay. A password on the game ends too, and
          anyone with the link can see the game again.
        </li>
      </ul>

      <h2 className="eyebrow">Cancelling and refunds</h2>
      <ul>
        <li>
          Cancel at any time in the <a href="https://polar.sh/dice-jar/portal">Polar customer page</a>. You also see your code there again.
        </li>
        <li>
          To ask for a refund, contact J. Garrett Vorbeck through <a href="https://iamgarrett.com">iamgarrett.com</a>. Polar pays refunds
          back to your card.
        </li>
      </ul>

      <h2 className="eyebrow">Publishers</h2>
      <p>
        Dice Jar is an independent production of J. Garrett Vorbeck. It is not affiliated with or endorsed by the publishers of the games
        its apps support.
      </p>
      <p>Glyph Quest is an independent production of J. Garrett Vorbeck and is not affiliated with Questing Beast LLC.</p>
      <p>
        Hearthfire is unofficial fan content by J. Garrett Vorbeck and is not affiliated with or endorsed by the Stonetop team. Stonetop is
        designed by Jeremy Strandberg.
      </p>
      <p>
        Corpseroll is an independent production by J. Garrett Vorbeck and is not affiliated with Ockult Örtmästare Games or Stockholm
        Kartell. It is published under the MÖRK BORG Third Party License. MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm
        Kartell.
      </p>
      <p>
        Flatline is an independent production by J. Garrett Vorbeck and is not affiliated with Tuesday Knight Games. Mothership is a
        tabletop RPG by Tuesday Knight Games.
      </p>
      <p>
        YOURCODENA.ME (Delta Green) is free and is not part of this subscription. The Delta Green fan policy does not allow paid features.
      </p>
      <p>
        The history of this page is public in the <a href="https://github.com/gvorbeck/dice-jar">GitHub repository</a>.
      </p>
    </main>
    <Footer />
  </>
);
