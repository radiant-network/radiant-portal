import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/base/shadcn/tooltip';
import { useI18n } from '@/components/hooks/i18n';

import Rating, { type RatingProps } from '../../rating';

type RatingCellProps = RatingProps & {
  tooltip?: string;
};
function RatingCell({ tooltip, ...props }: RatingCellProps) {
  const { t } = useI18n();
  const { rating = 0, numberOfStars = 4 } = props;
  const ratingElement = (
    <Rating role="img" aria-label={t('a11y.rating.value', { rating, max: numberOfStars })} {...props} />
  );

  if (!tooltip) return ratingElement;

  return (
    <Tooltip>
      <TooltipTrigger>{ratingElement}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
export default RatingCell;
