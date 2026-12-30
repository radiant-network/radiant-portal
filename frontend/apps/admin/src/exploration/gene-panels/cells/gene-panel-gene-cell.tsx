import type { GenePanelHgncChange } from '@/api/api';

import GenePanelHgncBadge from '../gene-panel-hgnc-badge';

type GenePanelGeneCellProps = {
  symbol: string;
  hgncChange?: GenePanelHgncChange;
};

function GenePanelGeneCell({ symbol, hgncChange }: GenePanelGeneCellProps) {
  return (
    <span className="flex items-center gap-2">
      <span className="font-semibold">{symbol}</span>
      <GenePanelHgncBadge change={hgncChange} />
    </span>
  );
}
export default GenePanelGeneCell;
