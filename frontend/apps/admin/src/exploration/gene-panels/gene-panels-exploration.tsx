import HeaderNavigation from '@/components/base/navigation/header-navigation';
import { useI18n } from '@/components/hooks/i18n';

import GenePanelsSection from './gene-panels-section';

export default function GenePanelsExploration() {
  const { t } = useI18n();

  return (
    <>
      <HeaderNavigation isLoading={false} title={t('admin.gene_panels.read_only.title')} variant="info" />
      <main className="min-h-0 flex-1 overflow-auto bg-muted p-3">
        <GenePanelsSection />
      </main>
    </>
  );
}
