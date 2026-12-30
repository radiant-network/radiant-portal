import type { ReactNode } from 'react';

import { Button } from '@/components/base/shadcn/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';

type GenePanelsToolbarButtonProps = {
  children: ReactNode;
  onClick: () => void;
  /** Why the action is not available. The button stays focusable so that the reason can be read. */
  disabledReason?: string;
};

function GenePanelsToolbarButton({ children, onClick, disabledReason }: GenePanelsToolbarButtonProps) {
  if (!disabledReason) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={onClick}>
        {children}
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" size="sm" variant="outline" aria-disabled className="opacity-50">
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{disabledReason}</TooltipContent>
    </Tooltip>
  );
}
export default GenePanelsToolbarButton;
