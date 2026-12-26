import { Footer } from './Footer';

export const Privacy = () => (
  <>
    <main id="main" className="legal wrap">
      <p className="eyebrow">
        <a href="/">Dice Jar</a>
      </p>
      <h1 className="legal__title">Privacy</h1>
      <p>Updated 26 December 2026.</p>
      <p>
        This page covers dicejar.games and every Dice Jar app: YOURCODENA.ME, Hearthfire, Codex.Quest, Glyph Quest, Corpseroll and Flatline.
        J. Garrett Vorbeck makes them. The apps show no ads, use no analytics and set no tracking cookies. Your data is never sold.
      </p>

      <h2 className="eyebrow">Apps without accounts</h2>
      <p>Every app except Codex.Quest works with no account.</p>
      <ul>
        <li>A game is a private link. Anyone who has the link can see and change the game, so share it only with your players.</li>
        <li>
          A premium game can have a password, and so can any YOURCODENA.ME game. Then only the browsers that typed it can see or change the
          game. Each of these browsers gets an anonymous Firebase sign-in: a random ID, with no name or email. The app stores the password
          only as a salted hash.
        </li>
        <li>The app stores what you type into a game: characters, notes and rolls. It asks for no name or email.</li>
        <li>Your browser keeps a list of the games you opened, in its local storage. The list stays on your device.</li>
        <li>
          In YOURCODENA.ME and Glyph Quest, a game connected to Discord stores the channel&apos;s webhook address, the Discord server&apos;s
          ID and the Discord user IDs of the players who claim a character.
        </li>
      </ul>

      <h2 className="eyebrow">Codex.Quest accounts</h2>
      <ul>
        <li>
          You sign in with an email and a password, or with Google. Firebase Authentication keeps your email address, and for Google
          sign-in, the name and picture that your Google account shares.
        </li>
        <li>Your characters and games belong to your account. The game master of a game sees the characters that players add to it.</li>
        <li>Anyone who has the link to a character sheet can see the sheet.</li>
        <li>An image that you upload for a character is stored with that character.</li>
      </ul>

      <h2 className="eyebrow">Payments</h2>
      <ul>
        <li>
          Supporter subscriptions are sold by <a href="https://polar.sh/legal/privacy">Polar</a>, the legal seller. Polar collects your
          name, email and payment details under its own privacy policy. Dice Jar never sees your card.
        </li>
        <li>
          When a supporter code turns premium on for a game, the app stores Polar&apos;s ID for the code with that game. It never stores the
          code.
        </li>
      </ul>

      <h2 className="eyebrow">Services</h2>
      <ul>
        <li>
          The apps run on Google Firebase: hosting, database, sign-in and server functions. Google keeps server logs, with IP addresses,
          under its <a href="https://cloud.google.com/terms/cloud-privacy-notice">Cloud privacy notice</a>.
        </li>
        <li>
          Some apps use reCAPTCHA Enterprise to stop bots. It sends data about your browser and device to Google, under the{' '}
          <a href="https://policies.google.com/privacy">Google privacy policy</a>.
        </li>
        <li>dicejar.games runs on GitHub Pages, which logs IP addresses. Every app loads short notices from dicejar.games.</li>
      </ul>

      <h2 className="eyebrow">Deletion and questions</h2>
      <p>
        To delete your data, or to ask about it, contact J. Garrett Vorbeck through <a href="https://iamgarrett.com">iamgarrett.com</a>. The
        history of this page is public in the <a href="https://github.com/gvorbeck/dice-jar">GitHub repository</a>.
      </p>
    </main>
    <Footer />
  </>
);
