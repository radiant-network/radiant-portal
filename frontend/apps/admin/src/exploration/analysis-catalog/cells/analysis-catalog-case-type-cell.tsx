import TextCell from '@/components/base/data-table/cells/text-cell';
import { useI18n } from '@/components/hooks/i18n';

type AnalysisCatalogCaseTypeCellProps = {
  code?: string;
};

function AnalysisCatalogCaseTypeCell({ code }: AnalysisCatalogCaseTypeCellProps) {
  const { t } = useI18n();

  return <TextCell>{code && t(`admin.analysis_catalog.case_types.${code}`)}</TextCell>;
}
export default AnalysisCatalogCaseTypeCell;
