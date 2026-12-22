import { Button } from '@dice-jar/browser';
import { Icon } from '@/components/ui';
import { Table } from '@/components/ui/composite';
import { Typography, Badge, Image } from '@/components/ui/core/display';
import { NumberInput } from '@/components/ui/core/primitives';
import type { TableColumn } from '@/components/ui/composite';
import type { CombatantWithInitiative } from '@/types';
import './Combat.css';

interface InitiativeTableProps {
  combatants: CombatantWithInitiative[];
  currentTurn: number;
  isCombatActive: boolean;
  loading?: boolean;
  onUpdateInitiative: (combatant: CombatantWithInitiative, newInitiative: number) => void;
  onSetCurrentTurn: (index: number) => void;
  onUpdateHp?: (combatant: CombatantWithInitiative, newHp: number) => void;
  onDeleteCombatant?: (combatant: CombatantWithInitiative, index: number) => void;
  onRollInitiativeForMonsters?: () => void;
  showHp?: boolean;
}

// Helper: Render combatant name cell
function renderCombatantNameCell(combatant: CombatantWithInitiative, isCurrentTurn: boolean, onTakeTurn: (() => void) | undefined) {
  return (
    <div className="initiative-name" data-current={isCurrentTurn || undefined}>
      {combatant.avatar && typeof combatant.avatar === 'string' && (
        <Image variant="avatar" size="xs" src={combatant.avatar} alt={`${combatant.name} avatar`} />
      )}
      <div>
        <Typography variant="bodySmall" color="zinc" title={combatant.name}>
          {combatant.name}
        </Typography>
        <div className="initiative-meta">
          <Typography variant="caption" color="secondary">
            AC {combatant.ac}
            {combatant.missileAc !== undefined && combatant.missileAc !== combatant.ac && ` (missile ${combatant.missileAc})`}
          </Typography>
          {onTakeTurn && !isCurrentTurn && (
            <Button onPress={onTakeTurn} variant="ghost" size="sm" aria-label={`Give ${combatant.name} the turn`}>
              Turn
            </Button>
          )}
          {combatant.isPlayer && (
            <Badge variant="secondary" size="sm">
              PLAYER
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper: Create name column
function createNameColumn(
  combatants: CombatantWithInitiative[],
  currentTurn: number,
  isCombatActive: boolean,
  onSetCurrentTurn: (index: number) => void,
): TableColumn {
  return {
    key: 'name',
    header: 'Combatant',
    cell: (combatant: Record<string, unknown>) => {
      const c = combatant as CombatantWithInitiative;
      const index = combatants.findIndex((cb) => cb.id === c.id);
      const isCurrentTurn = isCombatActive && index === currentTurn;
      const takeTurn = () => onSetCurrentTurn(index);
      return renderCombatantNameCell(c, isCurrentTurn, isCombatActive ? takeTurn : undefined);
    },
    sortable: false,
    width: '40%',
  };
}

// Helper: Create initiative column
function createInitiativeColumn(onUpdateInitiative: (combatant: CombatantWithInitiative, newInitiative: number) => void): TableColumn {
  return {
    key: 'initiative',
    header: 'Initiative ↓',
    cell: (combatant: Record<string, unknown>) => {
      const c = combatant as CombatantWithInitiative;
      const handleInitiativeChange = (value: number | undefined) => {
        if (value !== undefined) {
          onUpdateInitiative(c, value);
        }
      };
      return (
        <NumberInput
          value={c.initiative || 0}
          onChange={handleInitiativeChange}
          minValue={1}
          maxValue={10}
          aria-label={`Initiative for ${c.name}`}
          className="initiative-input"
        />
      );
    },
    sortable: false,
    align: 'center' as const,
    width: '35%',
  };
}

// Helper: Create HP column
function createHpColumn(
  onUpdateHp: ((combatant: CombatantWithInitiative, newHp: number) => void) | undefined,
  hasDeleteColumn: boolean,
): TableColumn {
  return {
    key: 'hp',
    header: 'HP',
    cell: (combatant: Record<string, unknown>) => {
      const c = combatant as CombatantWithInitiative;
      const { current: currentHp, max: maxHp } = c.hp;

      const handleHpChange = (value: number | undefined) => {
        if (onUpdateHp && value !== undefined) {
          onUpdateHp(c, value);
        }
      };
      return (
        <div className="initiative-hp">
          <NumberInput
            value={currentHp}
            onChange={handleHpChange}
            minValue={0}
            maxValue={maxHp}
            aria-label={`Current HP for ${c.name}`}
            className="initiative-hp__input"
          />
        </div>
      );
    },
    align: 'center' as const,
    width: hasDeleteColumn ? '20%' : '25%',
  };
}

// Helper: Create delete column
function createDeleteColumn(
  combatants: CombatantWithInitiative[],
  onDeleteCombatant: (combatant: CombatantWithInitiative, index: number) => void,
): TableColumn {
  return {
    key: 'actions',
    header: '',
    cell: (combatant: Record<string, unknown>) => {
      const c = combatant as CombatantWithInitiative;
      const index = combatants.findIndex((cb) => cb.id === c.id);

      return (
        <Button
          onPress={() => onDeleteCombatant(c, index)}
          variant="destructive"
          size="sm"
          className="initiative-delete"
          icon={<Icon name="trash" size="sm" />}
          aria-label={`Remove ${c.name} from combat`}
        />
      );
    },
    sortable: false,
    align: 'center' as const,
    width: '5%',
  };
}

// Helper: Adjust column widths
function adjustColumnWidths(columns: TableColumn[], showHp: boolean, hasDeleteColumn: boolean): void {
  if (!hasDeleteColumn) return;

  if (showHp) {
    // With HP column: Combatant | Initiative | HP | Delete
    if (columns[0]) columns[0].width = '35%';
    if (columns[1]) columns[1].width = '30%';
    if (columns[2]) columns[2].width = '20%';
  } else {
    // Without HP column: Combatant | Initiative | Delete
    if (columns[0]) columns[0].width = '40%';
    if (columns[1]) columns[1].width = '50%';
  }
}

// Helper: Build all columns
function buildColumns(
  combatants: CombatantWithInitiative[],
  currentTurn: number,
  isCombatActive: boolean,
  showHp: boolean,
  onUpdateInitiative: (combatant: CombatantWithInitiative, newInitiative: number) => void,
  onUpdateHp: ((combatant: CombatantWithInitiative, newHp: number) => void) | undefined,
  onDeleteCombatant: ((combatant: CombatantWithInitiative, index: number) => void) | undefined,
  onSetCurrentTurn: (index: number) => void,
): TableColumn[] {
  const columns: TableColumn[] = [
    createNameColumn(combatants, currentTurn, isCombatActive, onSetCurrentTurn),
    createInitiativeColumn(onUpdateInitiative),
  ];

  const hasDeleteColumn = !!onDeleteCombatant;

  if (showHp) {
    columns.push(createHpColumn(onUpdateHp, hasDeleteColumn));
  }

  if (onDeleteCombatant) {
    columns.push(createDeleteColumn(combatants, onDeleteCombatant));
  }

  adjustColumnWidths(columns, showHp, hasDeleteColumn);

  return columns;
}

export default function InitiativeTable({
  combatants,
  currentTurn,
  isCombatActive,
  loading = false,
  onUpdateInitiative,
  onSetCurrentTurn,
  onUpdateHp,
  onDeleteCombatant,
  onRollInitiativeForMonsters,
  showHp = true,
}: InitiativeTableProps) {
  const combatColumns = buildColumns(
    combatants,
    currentTurn,
    isCombatActive,
    showHp,
    onUpdateInitiative,
    onUpdateHp,
    onDeleteCombatant,
    onSetCurrentTurn,
  );

  const hasUnrolledMonsters = isCombatActive && combatants.some((c) => !c.isPlayer && c.initiative === 0);

  return (
    <div>
      {hasUnrolledMonsters && onRollInitiativeForMonsters && (
        <div className="initiative-roll">
          <Button onPress={() => onRollInitiativeForMonsters()} variant="secondary" size="sm">
            Roll Initiative for Monsters
          </Button>
        </div>
      )}

      <Table
        columns={combatColumns}
        data={combatants}
        loading={loading}
        sort={{ key: 'initiative', direction: 'desc' }}
        hoverable
        getRowKey={(combatant: Record<string, unknown>, index: number) => (combatant as CombatantWithInitiative).id ?? String(index)}
      />
    </div>
  );
}
