import { DiceJarFooter } from '@dice-jar/browser';
import { Typography } from '@/components/ui';
import './Footer.css';

export function Footer() {
  return (
    <DiceJarFooter className="site-footer" creditClassName="site-footer__credit" linkClassName="footer-link">
      <nav aria-label="Footer Navigation" className="site-footer__links">
        <a
          href="https://github.com/gvorbeck/dice-jar/blob/main/apps/bfrpg/LICENSE"
          target="_blank"
          rel="noreferrer noopener"
          data-testid="license-link"
          className="footer-link"
        >
          License
        </a>
        <a
          href="https://www.freeprivacypolicy.com/live/fbe666aa-8172-4c25-86b3-f8b190191f9c"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="privacy-policy-link"
          className="footer-link"
        >
          Privacy Policy
        </a>
      </nav>
      {/* CC BY-SA 4.0 section 3(a) asks for the creator, the copyright notice, the license and a note that we changed the text. */}
      <Typography variant="bodySmall" color="secondary">
        Game content is adapted from the{' '}
        <a href="https://basicfantasy.org" target="_blank" rel="noopener noreferrer" className="footer-link">
          Basic Fantasy Role-Playing Game
        </a>
        , 4th Edition, Release 142, Copyright &copy; 2006-2025 Chris Gonnerman and contributors, under{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="footer-link">
          CC BY-SA 4.0
        </a>
        . Codex.Quest is not affiliated with or endorsed by the Basic Fantasy Role-Playing Game Project.
      </Typography>
      <Typography variant="bodySmall" color="secondary">
        &copy; {new Date().getFullYear()}{' '}
        <a href="https://iamgarrett.com" target="_blank" rel="noopener noreferrer" className="footer-link">
          J. Garrett Vorbeck
        </a>
      </Typography>
    </DiceJarFooter>
  );
}
