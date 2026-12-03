import type { PropsWithChildren } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { cn } from '@/components/lib/utils';

import EmptyField from './empty-field';

type InformationFieldProps = {
  label: string;
  labelTooltipText?: string;
  tooltipText?: string;
  valueAlign?: 'left' | 'right';
  divider?: boolean;
};

function InformationField({
  label,
  labelTooltipText,
  children,
  tooltipText,
  valueAlign = 'left',
  divider = false,
}: PropsWithChildren<InformationFieldProps>) {
  const labelOrPlaceholder = label !== undefined ? label : <EmptyField />;
  const labelContent = !labelTooltipText ? (
    labelOrPlaceholder
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="underline decoration-dotted underline-offset-4">
          {labelOrPlaceholder}
          <span className="sr-only">{labelTooltipText}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{labelTooltipText}</TooltipContent>
    </Tooltip>
  );

  const isEmptyChildren = children === undefined || children === null || children === '';
  const contentOrPlaceholder = isEmptyChildren ? <EmptyField /> : children;
  const content = !tooltipText ? (
    contentOrPlaceholder
  ) : (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>
          {contentOrPlaceholder}
          <span className="sr-only">{tooltipText}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  );

  return (
    // The divider skips the last field of its container
    <div className={cn('inline-flex gap-2 justify-between text-sm', divider && 'pb-2 not-last:border-b')}>
      <span className="text-muted-foreground flex-1">{labelContent}</span>
      <span className={valueAlign === 'right' ? 'shrink-0 text-right' : 'flex-1'}>{content}</span>
    </div>
  );
}
export default InformationField;
