import { TRAITS_COL_A, TRAITS_COL_B } from '@/rules/steading';
import { Text, Stack } from '@/ui';
import {
  STONETOP_NAMES_STR,
  MARSHEDGE_NAMES_STR,
  HILLFOLK_NAMES_STR,
  SOUTHERN_NAMES_STR,
  MANMARCH_NAMES_STR,
  BARRIER_PASS_NAMES_STR,
} from '@/lib/npcNames';

export const ReferenceNames = () => (
  <Stack gap={4}>
    <Text size="xs" color="muted">
      Pick one, make one up, or ask a player to.
    </Text>
    <Text size="xs">{`**Stonetop** (Welsh): ${STONETOP_NAMES_STR}`}</Text>
    <Text size="xs">{`**Marshedge** (Irish): ${MARSHEDGE_NAMES_STR}`}</Text>
    <Text size="xs">{`**Hillfolk** (Breton, clipped): ${HILLFOLK_NAMES_STR}`}</Text>
    <Text size="xs">{`**Southern** (Greek, Hebrew, Persian, Arabic): ${SOUTHERN_NAMES_STR}`}</Text>
    <Text size="xs">{`**Manmarch** (Germanic): ${MANMARCH_NAMES_STR}`}</Text>
    <Text size="xs">{`**Barrier Pass** (Tibetan, Nepali): ${BARRIER_PASS_NAMES_STR}`}</Text>
    <Text size="xs" color="muted">
      *Gordin's Delve: choose from other lists; everyone there comes from somewhere else.*
    </Text>
  </Stack>
);

export const NpcTraits = () => (
  <>
    <Text size="xs" color="muted">
      Assign as needed; choose from this list or make up your own.
    </Text>
    <div className="steading-reference-traits-grid playbook-shared-grid2">
      <ul className="steading-reference-traits-list" aria-label="NPC traits (first half)">
        {TRAITS_COL_A.map((t) => (
          <li key={t} className="steading-reference-trait">
            {t}
          </li>
        ))}
      </ul>
      <ul className="steading-reference-traits-list" aria-label="NPC traits (second half)">
        {TRAITS_COL_B.map((t) => (
          <li key={t} className="steading-reference-trait">
            {t}
          </li>
        ))}
      </ul>
    </div>
  </>
);
