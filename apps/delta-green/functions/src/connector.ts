// A read-only MCP server (Streamable HTTP, no sessions) so an assistant can read a game's current sheets.
// The key is the last part of the URL: connectorKeys/{key} → { gameId }. The owner makes and deletes keys in the console.
import { getFirestore } from 'firebase-admin/firestore';
import { bondScoreOf, capsOf, conditionsOf, adaptNote, maxSanOf, testsOf } from '../../src/model/live';
import { agentLabel } from '../../src/model/names';
import { activeBonds, matches, motivationsOf, professionOf } from '../../src/rules';
import { agentsPath } from '../../src/lib/paths';
import { agentOf } from './dg.js';

const KEY = /^[A-Za-z0-9_-]{32,128}$/; // long enough to be unguessable, and never a path

const TOOL = {
  name: 'get_agents',
  title: 'Get Agents',
  description:
    'Current Delta Green character sheets for the game: HP, WP, SAN, Breaking Point, every test chance, conditions, Bonds, motivations, disorders and background. Test chances do not include the listed penalties.',
  inputSchema: {
    type: 'object',
    properties: { name: { type: 'string', description: 'Part of a codename or name. Leave out to get every Agent.' } },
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

async function getAgents(gameId: string, name: string): Promise<string> {
  const docs = (await getFirestore().collection(agentsPath(gameId)).get()).docs;
  const sheets = docs.flatMap((d) => {
    const data = d.data();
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
  params?: { protocolVersion?: unknown; name?: unknown; arguments?: { name?: unknown } };
}

/** One HTTP request in, its status and JSON body out. */
export async function answer(method: string, key: string, body: unknown): Promise<{ status: number; body?: object }> {
  const gameId = KEY.test(key) ? ((await getFirestore().doc(`connectorKeys/${key}`).get()).get('gameId') as unknown) : undefined;
  if (typeof gameId !== 'string' || !gameId) return { status: 404 };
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
      const name = req.params.arguments?.name;
      return reply({ content: [{ type: 'text', text: await getAgents(gameId, typeof name === 'string' ? name : '') }] });
    }
    default:
      return fail(-32601, 'Method not found');
  }
}
