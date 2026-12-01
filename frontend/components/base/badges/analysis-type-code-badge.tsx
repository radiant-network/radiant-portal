import { useRef } from 'react';
import { Biohazard, User, Users } from 'lucide-react';

import { Badge } from '@/components/base/shadcn/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import useIsTruncated from '@/components/hooks/use-is-truncated';

export type AnalysisTypeCode = 'somatic' | 'germline' | 'germline_family';

type AnalysisTypeCodeProps = {
  code: AnalysisTypeCode;
  iconOnly?: boolean;
};

const icons = {
  somatic: Biohazard,
  germline: User,
  germline_family: Users,
};

function AnalysisTypeCodeBadge({ code, iconOnly = false }: AnalysisTypeCodeProps) {
  const { t } = useI18n();
  const labelRef = useRef<HTMLSpanElement>(null);

  const Icon = icons[code];
  const label = t(`case_exploration.analysis_type_code.${code}`);
  const isLabelTruncated = useIsTruncated(labelRef, label);

  if (iconOnly) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="secondary" iconOnly>
            <Icon />
            <span className="sr-only">{label}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Badge variant="secondary" className="max-w-full">
      <Icon />
      <Tooltip>
        <TooltipTrigger asChild>
          <span ref={labelRef} className="truncate">
            {label}
          </span>
        </TooltipTrigger>
        {isLabelTruncated && <TooltipContent>{label}</TooltipContent>}
      </Tooltip>
    </Badge>
  );
}

export default AnalysisTypeCodeBadge;
