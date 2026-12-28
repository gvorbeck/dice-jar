import type { Fact } from '@dice-jar/app';
import { activeBonds, disorderOf, featureOf, motivationsOf, professionOf, type SkillLine } from '@/rules';
import { STATS, STAT_NAMES } from '@/rules/data/creation';
import { DETAIL_FIELDS, type Character } from './character';
import { adaptedBy } from './live';

// The personnel file as rows to read. The Review step and the sheet both show it.

/** "60%, professional, adjusted +5" */
export const skillText = (s: SkillLine) =>
  [`${s.total}%`, s.professional !== null && 'professional', s.adjust && `adjusted ${s.adjust > 0 ? '+' : ''}${s.adjust}`]
    .filter(Boolean)
    .join(', ');

export const fileRows = (c: Character): Fact[] => [
  { label: 'Profession', value: professionOf(c)?.name ?? '—' },
  ...DETAIL_FIELDS.filter((f) => f.key === 'name' || c.details[f.key].trim()).map((f) => ({
    label: f.label.replace(' (optional)', ''),
    value: c.details[f.key].trim() || '—',
  })),
];
export const featureRows = (c: Character): Fact[] =>
  STATS.flatMap((s) => {
    const feature = featureOf(s, c.stats[s]);
    return feature ? [{ label: STAT_NAMES[s], value: feature }] : [];
  });
export const statRows = (c: Character): Fact[] =>
  STATS.map((s) => ({
    label: `${s} ${STAT_NAMES[s]}`,
    value: [c.stats[s], `×5 = ${c.stats[s] * 5}%`, featureOf(s, c.stats[s])].filter(Boolean).join(' · '),
  }));
export const tieRows = (c: Character, score: number): Fact[] => [
  ...activeBonds(c).map((b, n) => ({ label: `Bond ${n + 1}: ${b.name}`, value: b.note ? `${score} · ${b.note}` : score })),
  ...motivationsOf(c).map((m, n) => ({ label: `Motivation ${n + 1}`, value: m })),
  ...(disorderOf(c) ? [{ label: 'Disorder', value: disorderOf(c) }] : []),
  { label: 'SAN loss without insanity, violence', value: adaptedBy(c, 'v') ? 'Adapted' : '☐ ☐ ☐' },
  { label: 'SAN loss without insanity, helplessness', value: adaptedBy(c, 'h') ? 'Adapted' : '☐ ☐ ☐' },
];
