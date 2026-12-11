// A read-only MCP server (Streamable HTTP, no sessions) so an assistant can read a game's current sheets.
// Like the site, a game is gated by its ID. There is no App Check here, so the limits below take its place.
import { BlockList, isIP } from 'node:net';
import { getFirestore } from 'firebase-admin/firestore';
import { adaptNote, bondScoreOf, capsOf, conditionsOf, maxSanOf, testsOf } from '../../src/model/live';
import { agentLabel } from '../../src/model/names';
import { activeBonds, matches, motivationsOf, professionOf } from '../../src/rules';
import { agentsPath, gamePath, isGameId } from '../../src/lib/paths';
import { cached } from './bot.js';
import { agentOf } from './dg.js';

// Claude's connectors call from this range only: https://platform.claude.com/docs/en/api/ip-addresses
const callers = new BlockList();
callers.addSubnet('160.79.104.0', 21);

const MAX_AGENTS = 30;
const CALLS_PER_MINUTE = 30;
// shortcut: counted per instance, which is the whole count only while agentsMcp has maxInstances 1.
let window = { start: 0, calls: 0 };
function tooMany(now = Date.now()) {
  if (now - window.start >= 60_000) window = { start: now, calls: 0 };
  return ++window.calls > CALLS_PER_MINUTE;
}

/** The front end appends the real address to X-Forwarded-For; anything before it is the caller's own text. */
export const callerIp = (forwarded: string | undefined, socket: string | undefined) => forwarded?.split(',').at(-1)?.trim() || socket || '';

const TOOL = {
  name: 'get_agents',
  title: 'Get Agents',
  description:
    'Current Delta Green character sheets in a yourcodena.me game: HP, WP, SAN, Breaking Point, every test chance, conditions, Bonds, motivations, disorders and background. Test chances do not include the listed penalties.',
  inputSchema: {
    type: 'object',
    properties: {
      game: { type: 'string', description: 'The game ID, the last part of yourcodena.me/g/<game ID>.' },
      name: { type: 'string', description: 'Part of a codename or name. Leave out to get every Agent.' },
    },
    required: ['game'],
  },
  annotations: { readOnlyHint: true },
};

function sheet(data: { character?: unknown; live?: unknown }): string {
  const { name, c, l, hasLive } = agentOf(data);
  const caps = capsOf(c, l);
  const list = (label: string, items: string[]) => (items.length ? [`${label}: ${items.join('; ')}`] : []);
  return [
    `## ${name}${hasLive ? '' : ' (no live sheet yet: starting values)'}`,
    `Name: ${c.details.name}`,
    `Profession: ${professionOf(c)?.name ?? 'none'}`,
    `HP ${l.hp}/${caps.hp} · WP ${l.wp}/${caps.wp} · SAN ${l.san}/${maxSanOf(c, l)} · BP ${l.bp}`,
    `Tests: ${testsOf({ c, l })
      .filter((t) => t.chance > 0)
      .map((t) => `${t.label} ${t.chance}`)
      .join(', ')}`,
    ...list('Conditions', conditionsOf(l).lines),
    ...list('Adaptation', adaptNote(l) ? [adaptNote(l)] : []),
    ...list(
      'Bonds',
      activeBonds(c).map((b) => `${b.name} ${bondScoreOf(c, l, b.i)}${b.note ? ` (${b.note})` : ''}`),
    ),
    ...list(
      'Motivations',
      motivationsOf(c).filter((m) => !l.dropped.includes(m)),
    ),
    ...list('Disorders', l.disorders),
    ...list('Failed skills this session', l.checked),
    ...Object.entries(c.details).flatMap(([k, v]) => (k === 'name' || k === 'codename' || !v.trim() ? [] : [`${k}: ${v.trim()}`])),
    ...list('Sheet notes', l.notes.trim() ? [l.notes.trim()] : []),
  ].join('\n');
}

/** A game's Agent documents, or null when there is no such game. Kept 30 s, so repeated calls cost no reads. */
const agentsIn = cached(async (gameId) => {
  const db = getFirestore();
  if (!(await db.doc(gamePath(gameId)).get()).exists) return null;
  return (await db.collection(agentsPath(gameId)).limit(MAX_AGENTS).get()).docs.map((d) => d.data());
}, 30_000);

async function getAgents(gameId: unknown, name: string): Promise<string> {
  const agents = typeof gameId === 'string' && isGameId(gameId) ? await agentsIn(gameId) : null;
  if (!agents) return 'No such game.';
  const sheets = agents.flatMap((data) => {
    if (!matches(`${data['codename'] ?? ''} ${data['name'] ?? ''}`, name)) return [];
    try {
      return [sheet(data)];
    } catch {
      return [`## ${agentLabel(data['codename'], data['name'])} (sheet cannot be read)`];
    }
  });
  if (sheets.length) return sheets.join('\n\n');
  return name ? 'No Agent by that name in this game.' : 'This game has no Agents.';
}

interface Rpc {
  id?: string | number;
  method?: string;
  params?: { protocolVersion?: unknown; name?: unknown; arguments?: { game?: unknown; name?: unknown } };
}

/** One HTTP request in, its status and JSON body out. */
export async function answer(method: string, ip: string, body: unknown): Promise<{ status: number; body?: object }> {
  if (!isIP(ip) || !callers.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')) return { status: 403 };
  if (method !== 'POST') return { status: 405 };

  const req = (body ?? {}) as Rpc;
  if (req.id === undefined) return { status: 202 }; // a notification gets no reply
  const reply = (result: object) => ({ status: 200, body: { jsonrpc: '2.0', id: req.id, result } });
  const fail = (code: number, message: string) => ({ status: 200, body: { jsonrpc: '2.0', id: req.id, error: { code, message } } });

  switch (req.method) {
    case 'initialize': {
      const asked = req.params?.protocolVersion;
      return reply({
        protocolVersion: typeof asked === 'string' ? asked : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'delta-green-agents', version: '1.0.0' },
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: [TOOL] });
    case 'tools/call': {
      if (req.params?.name !== TOOL.name) return fail(-32602, 'Unknown tool');
      if (tooMany()) return { status: 429 };
      const { game, name } = req.params.arguments ?? {};
      return reply({ content: [{ type: 'text', text: await getAgents(game, typeof name === 'string' ? name.slice(0, 100) : '') }] });
    }
    default:
      return fail(-32601, 'Method not found');
  }
}
