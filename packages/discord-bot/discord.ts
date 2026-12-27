// The parts of Discord's HTTP API every app's bot uses. Functions don't bundle @dice-jar packages, so they import this by relative path.
import { createPublicKey, verify } from 'node:crypto';

/**
 * Player-typed text goes into one line with no Markdown, links or headings. `allowed_mentions` already blocks pings,
 * but Discord still draws @everyone and <@id> as mention pills, so a zero-width space after each @ keeps them plain text.
 */
export const plain = (s: string, max = 100) =>
  s
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .replace(/([\\*_~`|>#[\]()-])/g, '\\$1')
    .replace(/@/g, '@\u200b');

/** A name in bold, made safe with `plain`; `or` when it comes out empty. */
export const bold = (s: string, or = '') => `**${plain(s) || or}**`;

const MAX_SKEW_MS = 5 * 60 * 1000;
const ED25519_SPKI = Buffer.from('302a300506032b6570032100', 'hex'); // DER prefix that turns Discord's raw 32-byte key into a key Node accepts

/** Discord signs every interaction with the app's key (Developer Portal → General Information → Public Key). Anything unsigned is rejected. */
export function verifyDiscord(publicKeyHex: string, signatureHex: string, timestamp: string, body: Buffer, now = Date.now()): boolean {
  if (!/^[0-9a-f]{64}$/i.test(publicKeyHex) || !/^[0-9a-f]{128}$/i.test(signatureHex) || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now - Number(timestamp) * 1000) > MAX_SKEW_MS) return false; // a captured request can't be replayed later
  const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI, Buffer.from(publicKeyHex, 'hex')]), format: 'der', type: 'spki' });
  return verify(null, Buffer.concat([Buffer.from(timestamp), body]), key, Buffer.from(signatureHex, 'hex'));
}
