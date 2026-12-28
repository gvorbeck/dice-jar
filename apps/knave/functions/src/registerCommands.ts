// Registers /gq with Discord. Run: npm --prefix apps/knave/functions run discord:register
import { register } from '../../../../packages/discord-bot/register';
import { GQ } from './commands.js';

await register(GQ);
