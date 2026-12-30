import DateCell from '@/components/base/data-table/cells/date-cell';

type GenePanelLastVersionCellProps = {
  date?: string;
  author?: string;
};

function GenePanelLastVersionCell({ date, author }: GenePanelLastVersionCellProps) {
  return (
    <div className="flex flex-col">
      <DateCell date={date} />
      {author && <span className="truncate text-sm text-muted-foreground">{author}</span>}
    </div>
  );
}
export default GenePanelLastVersionCell;
