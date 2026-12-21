import type { AnalysisCatalogResult } from '@/api/api';
import AnchorLink from '@/components/base/navigation/anchor-link';
import { useI18n } from '@/components/hooks/i18n';

import { localizedAnalysisName } from '../analysis-catalog-utils';

type AnalysisCatalogNameCellProps = {
  analysis: AnalysisCatalogResult;
  onEdit: (analysis: AnalysisCatalogResult) => void;
};

function AnalysisCatalogNameCell({ analysis, onEdit }: AnalysisCatalogNameCellProps) {
  const { language } = useI18n();
  const name = localizedAnalysisName(analysis, language);
  const otherName = language === 'fr' ? analysis.name_en : analysis.name_fr;

  return (
    <div className="flex flex-col">
      <AnchorLink
        component="button"
        variant="secondary"
        size="sm"
        external={false}
        className="w-fit font-semibold hover:no-underline"
        onClick={() => onEdit(analysis)}
      >
        {name}
      </AnchorLink>
      {otherName && otherName !== name && <span className="text-sm">{otherName}</span>}
      <span className="text-sm text-muted-foreground">{analysis.code}</span>
    </div>
  );
}
export default AnalysisCatalogNameCell;
