// Registers /dg with Discord. Run: npm --prefix functions run discord:register
import { register } from '../../../../packages/discord-bot/register';
import { DG } from './commands.js';

await register(DG);
