import { type ComponentProps, useRef } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import useIsTruncated from '@/components/hooks/use-is-truncated';
import { cn } from '@/components/lib/utils';

type TruncatedTextTooltipProps = Omit<ComponentProps<'span'>, 'children'> & {
  text: string;
  contentClassName?: string;
};

function TruncatedTextTooltip({ text, className, contentClassName, ...props }: TruncatedTextTooltipProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isTruncated = useIsTruncated(ref, text);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span ref={ref} className={cn('block min-w-0 truncate', className)} {...props}>
          {text}
        </span>
      </TooltipTrigger>
      {isTruncated && <TooltipContent className={contentClassName}>{text}</TooltipContent>}
    </Tooltip>
  );
}

export default TruncatedTextTooltip;
