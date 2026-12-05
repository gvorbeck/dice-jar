import { lazy, Suspense, type ComponentType } from 'react';
import { PLAYBOOKS } from '@/lib/constants';
import { PlaybookColumns, Stack, Spinner, ArrangeableColumn } from '@/ui';
import { Background, RadioSelect, Appearance, Stats, Moves, SpecialPossessions, Introductions } from '@/character/sections';
import { BACKGROUND_OPTIONS, FOX_LIFE_OF_CRIME_BACKGROUND } from '@/rules/characterCreation/backgroundOptions';
import { INSTINCT_OPTIONS } from '@/rules/characterCreation/instinctOptions';
import { APPEARANCE_OPTIONS } from '@/rules/characterCreation/appearanceOptions';
import { PLACE_OF_ORIGIN_OPTIONS } from '@/rules/characterCreation/placeOfOriginOptions';
import { SPECIAL_POSSESSIONS_OPTIONS } from '@/rules/characterCreation/specialPossessionsOptions';
import { INTRODUCTIONS_OPTIONS } from '@/rules/characterCreation/introductionsOptions';
import type { CharacterData, PlaybookType } from '@/model';

// Each playbook's own sections are lazy-loaded so a character page
// only downloads the active playbook's chunk, not all nine. Lazy calls that
// import from the same per-playbook barrel share a single Rollup chunk, so e.g.
// BlessedSacredPouch and BlessedEarthMother land together in the blessed chunk.
const BlessedSacredPouch = lazy(() => import('@/character/playbooks/blessed').then((m) => ({ default: m.BlessedSacredPouch })));
const BlessedEarthMother = lazy(() => import('@/character/playbooks/blessed').then((m) => ({ default: m.BlessedEarthMother })));
const FoxTallTales = lazy(() => import('@/character/playbooks/fox').then((m) => ({ default: m.FoxTallTales })));
const HeavyViolence = lazy(() => import('@/character/playbooks/heavy').then((m) => ({ default: m.HeavyViolence })));
const JudgeChronicle = lazy(() => import('@/character/playbooks/judge').then((m) => ({ default: m.JudgeChronicle })));
const JudgeLawkeeper = lazy(() => import('@/character/playbooks/judge').then((m) => ({ default: m.JudgeLawkeeper })));
const LightbearerPraiseTheDay = lazy(() =>
  import('@/character/playbooks/lightbearer').then((m) => ({ default: m.LightbearerPraiseTheDay })),
);
const MarshalWarStories = lazy(() => import('@/character/playbooks/marshal').then((m) => ({ default: m.MarshalWarStories })));
const RangerSomethingWicked = lazy(() => import('@/character/playbooks/ranger').then((m) => ({ default: m.RangerSomethingWicked })));
const SeekerCollection = lazy(() => import('@/character/playbooks/seeker').then((m) => ({ default: m.SeekerCollection })));
const WouldBeHeroFearAnger = lazy(() => import('@/character/playbooks/would-be-hero').then((m) => ({ default: m.WouldBeHeroFearAnger })));

type PlaybookSectionComponent = ComponentType<{ data: CharacterData | undefined; onSave: (data: Partial<CharacterData>) => Promise<void> }>;
type PlaybookSectionEntry = { key: string; label: string; Component: PlaybookSectionComponent };

const PLAYBOOK_SECTIONS: Partial<Record<PlaybookType, PlaybookSectionEntry[]>> = {
  blessed: [
    { key: 'sacred-pouch', label: 'Sacred Pouch', Component: BlessedSacredPouch },
    { key: 'earth-mother', label: 'The Earth Mother', Component: BlessedEarthMother },
  ],
  fox: [{ key: 'tall-tales', label: 'Tall Tales', Component: FoxTallTales }],
  heavy: [{ key: 'violence', label: 'A History of Violence', Component: HeavyViolence }],
  judge: [
    { key: 'chronicle', label: 'The Chronicle', Component: JudgeChronicle },
    { key: 'lawkeeper', label: 'The Lawkeeper', Component: JudgeLawkeeper },
  ],
  lightbearer: [{ key: 'praise-the-day', label: 'Praise the Day', Component: LightbearerPraiseTheDay }],
  marshal: [{ key: 'war-stories', label: 'War Stories', Component: MarshalWarStories }],
  ranger: [{ key: 'something-wicked', label: 'Something Wicked This Way Comes', Component: RangerSomethingWicked }],
  seeker: [{ key: 'collection', label: 'Collection', Component: SeekerCollection }],
  'would-be-hero': [{ key: 'fear-anger', label: 'Fear & Anger', Component: WouldBeHeroFearAnger }],
};

const WOULD_BE_HERO_SCORE_INSTRUCTION = 'Assign these scores: 1, 0, 0, 0, 0, -1. When a debility is marked, you roll with disadvantage.';

export const PCPlaybookTab = ({
  playbook,
  data,
  level,
  playbookOption,
  onSave,
  insertInstinctNote,
}: {
  playbook: PlaybookType;
  data: CharacterData | undefined;
  level: number;
  playbookOption: (typeof PLAYBOOKS)[number];
  onSave: (data: Partial<CharacterData>) => Promise<void>;
  insertInstinctNote: string | undefined;
}) => {
  const foxChooseOverride =
    playbook === 'fox' && data?.background === FOX_LIFE_OF_CRIME_BACKGROUND ? { count: 3, note: '+1 from A Life of Crime' } : undefined;

  const pfgLevels = playbook === 'would-be-hero' ? data?.typeMoveCheckListLevels?.['wbh-potential-for-greatness'] : undefined;
  const pfgDamageUpgrade = !!pfgLevels?.['pfg-damage'];
  const pfgHpUpgrade = !!pfgLevels?.['pfg-hp'];
  const damage = pfgDamageUpgrade ? 'd8' : playbookOption?.damage;
  const hpMax = pfgHpUpgrade ? (playbookOption?.hpMax ?? 0) + 4 : playbookOption?.hpMax;

  return (
    <div className="col gap-6">
      <PlaybookColumns
        left={
          <ArrangeableColumn
            id="playbook-left"
            items={[
              {
                key: 'stats',
                label: 'Stats',
                node: (
                  <Stats
                    data={data}
                    onSave={onSave}
                    hpMax={hpMax}
                    damage={damage}
                    scoreInstruction={playbook === 'would-be-hero' ? WOULD_BE_HERO_SCORE_INSTRUCTION : undefined}
                  />
                ),
              },
              {
                key: 'background',
                label: 'Background',
                node: (
                  <Background playbookKey={playbook} options={BACKGROUND_OPTIONS[playbook]} level={level} data={data} onSave={onSave} />
                ),
              },
            ]}
          />
        }
        right={
          <ArrangeableColumn
            id="playbook-right"
            items={[
              {
                key: 'instinct',
                label: 'Instinct',
                node: (
                  <RadioSelect
                    playbookKey={playbook}
                    options={INSTINCT_OPTIONS[playbook]}
                    data={data}
                    onSave={onSave}
                    customKey="instinctCustom"
                    overrideNote={insertInstinctNote}
                  />
                ),
              },
              {
                key: 'appearance',
                label: 'Appearance',
                node: <Appearance rows={APPEARANCE_OPTIONS[playbook]} data={data} onSave={onSave} />,
              },
              {
                key: 'origin',
                label: 'Place of Origin',
                node: (
                  <RadioSelect
                    playbookKey={playbook}
                    title="Place of Origin"
                    options={PLACE_OF_ORIGIN_OPTIONS[playbook]}
                    data={data}
                    onSave={onSave}
                    dataKey="placeOfOrigin"
                    noCustom
                    instruction="Stonetop is your home, or close enough, but where are you (or your family) from originally? Pick an origin, then choose a matching name or make up your own — edit it in the header above."
                  />
                ),
              },
            ]}
          />
        }
      />
      <PlaybookColumns full={<Moves playbook={playbook} data={data} onSave={onSave} level={level} />} />
      <PlaybookColumns
        full={
          <SpecialPossessions
            config={SPECIAL_POSSESSIONS_OPTIONS[playbook]}
            data={data}
            onSave={onSave}
            level={level}
            chooseOverride={foxChooseOverride}
          />
        }
      />
      <PlaybookColumns
        left={
          PLAYBOOK_SECTIONS[playbook] ? (
            <Suspense
              fallback={
                <div className="character-playbook-centered">
                  <Spinner />
                </div>
              }
            >
              <Stack gap={6}>
                <ArrangeableColumn
                  id="playbook-extras"
                  items={PLAYBOOK_SECTIONS[playbook]!.map(({ key, label, Component }) => ({
                    key,
                    label,
                    node: <Component data={data} onSave={onSave} />,
                  }))}
                />
              </Stack>
            </Suspense>
          ) : undefined
        }
        right={<Introductions config={INTRODUCTIONS_OPTIONS[playbook]} data={data} onSave={onSave} />}
      />
    </div>
  );
};
