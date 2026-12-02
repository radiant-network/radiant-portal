import { useI18n } from '@/components/hooks/i18n';

import BadgeCell from './badge-cell';

type ExperimentalStrategyCellProps = {
  code: string;
};
function ExperimentalStrategyCell({ code }: ExperimentalStrategyCellProps) {
  const { t } = useI18n();

  return (
    <BadgeCell
      className="uppercase"
      variant="secondary"
      tooltip={code && t(`common.experimental_strategy.${code}`, code)}
    >
      {code}
    </BadgeCell>
  );
}

export default ExperimentalStrategyCell;
