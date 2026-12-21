import { useMemo, useRef } from 'react';
import {
  FlexRender,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type RowSelectionState,
} from '@tanstack/react-table';
import { SearchIcon } from 'lucide-react';

import { Skeleton } from '@/components/base/shadcn/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  tableHeadVariants,
  TableRow,
} from '@/components/base/shadcn/table';
import { useI18n } from '@/components/hooks/i18n';
import useIsScrollable from '@/components/hooks/use-is-scrollable';
import { cn } from '@/components/lib/utils';

import Empty from '../empties/empty';

import { HEADER_HEIGHT, ROW_HEIGHT, type TableColumnDef, useAppTable } from './data-table';

const TABLE_MAX_HEIGHT = HEADER_HEIGHT + ROW_HEIGHT * 10;
const SKELETON_ROW_COUNT = 10;

type SimpleTableProps<TData extends RowData> = {
  variant?: 'default' | 'borderless' | 'border';
  data: TData[];
  columns: TableColumnDef<TData, any>[];
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  fullHeight?: boolean;
  loading?: boolean;
  dataCy?: string;
};

/**
 * DisplayTable
 * Only display data in a table.
 * @see For more complexe case (needs pagination, re-order, re-sizing etc..) use DataTable instead
 */
function DisplayTable({
  columns,
  variant = 'default',
  data,
  rowSelection = {},
  onRowSelectionChange,
  fullHeight = false,
  loading = false,
  dataCy,
}: SimpleTableProps<any>) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  // The shared table hook paginates: one page as large as the data renders every row
  const pagination = useMemo<PaginationState>(
    () => ({ pageIndex: 0, pageSize: Math.max(data.length, 1) }),
    [data.length],
  );
  const table = useAppTable({
    state: {
      rowSelection,
      pagination,
    },
    data,
    columns,
    enableRowSelection: !!onRowSelectionChange && !!rowSelection,
    onRowSelectionChange: onRowSelectionChange,
  });
  const hasRows = table.getRowModel().rows.length > 0;
  const hasFooter = table
    .getFooterGroups()
    .some(group => group.headers.some(header => header.column.columnDef.footer != null));
  const isScrollable = useIsScrollable(containerRef, `${loading}-${data.length}-${columns.length}-${fullHeight}`);

  return (
    <div
      ref={containerRef}
      className="rounded-md w-full overflow-auto"
      style={fullHeight ? undefined : { maxHeight: `${TABLE_MAX_HEIGHT}px` }}
      role={isScrollable ? 'region' : undefined}
      aria-label={isScrollable ? t('a11y.display_table.scroll_region') : undefined}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be reachable by keyboard
      tabIndex={isScrollable ? 0 : undefined}
    >
      <span role="status" className="sr-only">
        {loading ? t('a11y.data_table.loading') : ''}
      </span>
      <Table
        data-cy={dataCy}
        className={cn({ 'border-collapse': variant == 'border' })}
        aria-hidden={loading || undefined}
      >
        <TableHeader>
          {table.getHeaderGroups().map(headerGroup => (
            <TableRow key={headerGroup.id} variant={variant}>
              {headerGroup.headers.map(header =>
                header.isPlaceholder ? (
                  <td
                    key={header.id}
                    className={tableHeadVariants().base({ className: 'h-[43px]' })}
                    style={{ width: `${header.getSize()}px` }}
                    colSpan={header.colSpan}
                  />
                ) : (
                  <TableHead
                    key={header.id}
                    className="h-[43px]"
                    style={{ width: `${header.getSize()}px` }}
                    colSpan={header.colSpan}
                  >
                    {loading ? <Skeleton className="w-full h-[24px]" /> : <FlexRender header={header} />}
                  </TableHead>
                ),
              )}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {loading &&
            Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
              <TableRow key={`skeleton-row-${index}`} variant={variant}>
                <TableCell colSpan={table.getAllLeafColumns().length} className="h-[41px]">
                  <Skeleton className="w-full h-[20px]" />
                </TableCell>
              </TableRow>
            ))}
          {!loading &&
            hasRows &&
            table.getRowModel().rows.map(row => (
              <TableRow key={row.id} variant={variant} data-state={row.getIsSelected() && 'selected'}>
                {row.getVisibleCells().map(cell => (
                  <TableCell key={cell.id} className="h-[41px]">
                    <FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {!loading && !hasRows && (
            <TableRow variant={variant}>
              <TableCell colSpan={table.getAllLeafColumns().length} className="h-24 text-center">
                <Empty title={t('common.table.no_result')} iconType="custom" icon={SearchIcon} size="mini" />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        {!loading && hasFooter && (
          <TableFooter>
            {table.getFooterGroups().map(footerGroup => (
              <TableRow key={footerGroup.id} variant={variant}>
                {footerGroup.headers.map(header => {
                  const footerColSpan = header.column.columnDef.meta?.footerColSpan;
                  if (footerColSpan === 0) return null;
                  return (
                    <TableCell
                      key={header.id}
                      style={{ width: `${header.getSize()}px` }}
                      colSpan={footerColSpan ?? header.colSpan}
                    >
                      {header.isPlaceholder ? null : <FlexRender footer={header} />}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableFooter>
        )}
      </Table>
    </div>
  );
}
export default DisplayTable;
