import EmptyField from '@/components/base/information/empty-field';
import { Badge } from '@/components/base/shadcn/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';
import { getPhenotypeConditionUrl } from '@/components/lib/external-links';
import { stripAgeRange } from '@/components/lib/string-format';

import AnchorLink from '../anchor-link';

export type PhenotypeConditionLinkProps = React.ComponentProps<'span'> & {
  name?: string;
  code?: string;
  onsetCode?: string;
  showCode?: boolean;
};
function PhenotypeConditionLink({ name, code, onsetCode, showCode = true, ...props }: PhenotypeConditionLinkProps) {
  const { t } = useI18n();

  if (!code) {
    return <EmptyField />;
  }

  const onsetLabel = onsetCode && t(`common.onset.${onsetCode}`, onsetCode);

  return (
    <span className="text-sm flex gap-1 text-foreground truncate" {...props}>
      <AnchorLink className="text-sm truncate" size="sm" href={getPhenotypeConditionUrl(code)} target="_blank">
        {name || code} {showCode && name && `(${code})`}
      </AnchorLink>
      {onsetLabel && (
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline">{stripAgeRange(onsetLabel)}</Badge>
          </TooltipTrigger>
          <TooltipContent>{onsetLabel}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}
export default PhenotypeConditionLink;
