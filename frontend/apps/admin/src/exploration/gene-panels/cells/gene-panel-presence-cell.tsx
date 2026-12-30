import { Check, Minus } from 'lucide-react';

import { useI18n } from '@/components/hooks/i18n';

type GenePanelPresenceCellProps = {
  isPresent: boolean;
};

function GenePanelPresenceCell({ isPresent }: GenePanelPresenceCellProps) {
  const { t } = useI18n();

  return (
    <span
      role="img"
      aria-label={t(isPresent ? 'a11y.gene_panels.gene_present' : 'a11y.gene_panels.gene_absent')}
      className={isPresent ? 'text-primary' : 'text-muted-foreground/50'}
    >
      {isPresent ? <Check className="size-4" /> : <Minus className="size-4" />}
    </span>
  );
}
export default GenePanelPresenceCell;
