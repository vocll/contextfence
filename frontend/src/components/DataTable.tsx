import { useId, type ReactNode } from "react";

export interface DataTableColumn<Row> {
  key: string;
  header: string;
  isRowHeader?: boolean;
  render: (row: Row) => ReactNode;
}

interface DataTableProps<Row> {
  caption: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  getRowKey: (row: Row) => string;
  emptyState?: ReactNode;
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  getRowKey,
  emptyState,
}: DataTableProps<Row>) {
  const captionId = useId();

  if (rows.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div tabIndex={0} role="region" aria-labelledby={captionId} className="cf-table-wrapper">
      <table className="cf-table">
        <caption id={captionId}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((col, colIndex) => {
                const isRowHeader = col.isRowHeader ?? colIndex === 0;
                if (isRowHeader) {
                  return (
                    <th key={col.key} scope="row">
                      {col.render(row)}
                    </th>
                  );
                }
                return (
                  <td key={col.key} data-label={col.header}>
                    {col.render(row)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
