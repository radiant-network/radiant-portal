import { Badge } from '@/components/base/shadcn/badge';
import TruncatedTextTooltip from '@/components/base/tooltips/truncated-text-tooltip';

import EmptyCell from './empty-cell';

type TaskTypeCellProps = {
  name?: string;
};

function TaskTypeCell({ name }: TaskTypeCellProps) {
  if (!name) return <EmptyCell />;

  return (
    <Badge variant="secondary" className="max-w-full">
      <TruncatedTextTooltip text={name} />
    </Badge>
  );
}

export default TaskTypeCell;
