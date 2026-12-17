export const Footer = () => (
  <footer className="footer wrap">
    <span>
      &copy; {new Date().getFullYear()} <a href="https://iamgarrett.com">J. Garrett Vorbeck</a>
    </span>
    <span className="footer__links">
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="https://bsky.app/profile/dicejar.games">Bluesky</a>
      <a href="https://github.com/gvorbeck/dice-jar">GitHub</a>
    </span>
  </footer>
);
