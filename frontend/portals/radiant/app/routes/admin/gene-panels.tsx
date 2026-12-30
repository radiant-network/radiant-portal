import { Navigate } from 'react-router';
import GenePanelsExploration from 'admin/exploration/gene-panels/gene-panels-exploration';

import { useLocalPath } from '@/components/hooks/use-local-path';
import { useCanOnlyViewGenePanels } from '@/components/hooks/use-tenant';

const GenePanelsRoute = () => {
  const canOnlyViewGenePanels = useCanOnlyViewGenePanels();
  const localPath = useLocalPath();

  return canOnlyViewGenePanels ? (
    <GenePanelsExploration />
  ) : (
    <Navigate to={localPath('/admin?section=gene_panels')} replace />
  );
};

export default GenePanelsRoute;
