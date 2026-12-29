type DataRow = { label: string; value: string; indent?: boolean };
type GroupRow = { group: string };
// An N-column row. Cells accept rich nodes, so callers can pass inline-formatted text (bold, italic, icons).
type CellsRow = {
  // Stable identifier for the row's React key, since rich-node cells can't be stringified into one.
  id: string;
  cells: React.ReactNode[];
};
type Row = DataRow | GroupRow | CellsRow;

const isGroup = (row: Row): row is GroupRow => 'group' in row;
const isCells = (row: Row): row is CellsRow => 'cells' in row;

type Props = {
  rows: Row[];
  title?: string;
  // Two-column tables pass a [label, value] tuple; N-column tables pass one header per cell.
  columnHeaders?: React.ReactNode[];
  bordered?: boolean;
};

export const Table = ({ rows, title, columnHeaders, bordered }: Props) => {
  const hasCells = rows.some(isCells);
  const columnCount = columnHeaders?.length ?? 2;
  // N-column (cells) tables keep every header left-aligned; only the classic two-column label/value
  // tables right-align the trailing value column.

  const table = (
    <table className={bordered ? 'bordered-table' : 'table'}>
      {columnHeaders && (
        <thead>
          <tr>
            {columnHeaders.map((header, i) => (
              <th key={`th-${i}-${typeof header === 'string' ? header : ''}`} className="table__th" data-start={hasCells || undefined}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((row, i) => {
          if (isGroup(row)) {
            return (
              <tr key={`group-${i}-${row.group}`} className="table__group-row">
                <td colSpan={columnCount} className="table__group-cell">
                  {row.group}
                </td>
              </tr>
            );
          }
          if (isCells(row)) {
            return (
              <tr key={`cells-${row.id}`} className="table__cells-row">
                {row.cells.map((cell, c) => (
                  <td key={`cell-${row.id}-${c}`} className="table__cell">
                    {cell}
                  </td>
                ))}
              </tr>
            );
          }
          return (
            <tr key={`row-${i}-${row.label}`}>
              <td className={row.indent ? 'table__cell-indent' : 'table__cell'}>{row.label}</td>
              <td className="table__value">{row.value}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  if (bordered) {
    return (
      <div className="table__wrapper">
        {title && <div className="table__title">{title}</div>}
        {table}
      </div>
    );
  }

  return table;
};
