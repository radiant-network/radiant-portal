import type { Term } from '@/api/api';
import EmptyCell from '@/components/base/data-table/cells/empty-cell';
import AnchorLink from '@/components/base/navigation/anchor-link';
import PhenotypeConditionLink from '@/components/base/navigation/phenotypes/phenotype-condition-link';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/base/shadcn/popover';
import { useI18n } from '@/components/hooks/i18n';

type AnalysisCatalogPhenotypesCellProps = {
  phenotypes: Term[];
};

function AnalysisCatalogPhenotypesCell({ phenotypes }: AnalysisCatalogPhenotypesCellProps) {
  const { t } = useI18n();

  if (phenotypes.length === 0) return <EmptyCell />;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <AnchorLink component="button" size="sm" external={false}>
          {t('admin.analysis_catalog.table.phenotypes_count', { count: phenotypes.length })}
        </AnchorLink>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96">
        <ol className="flex flex-col gap-2">
          {phenotypes.map(phenotype => (
            <li key={phenotype.id}>
              <PhenotypeConditionLink code={phenotype.id} name={phenotype.name} />
            </li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  );
}
export default AnalysisCatalogPhenotypesCell;
