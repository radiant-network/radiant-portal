import type { ReactNode } from 'react';

import { Button } from '@/components/base/shadcn/button';
import { SheetFooter } from '@/components/base/shadcn/sheet';
import { useI18n } from '@/components/hooks/i18n';

type GenePanelReadFooterProps = {
  canManage: boolean;
  onClose: () => void;
  onDelete: () => void;
  children?: ReactNode;
};

function GenePanelReadFooter({ canManage, onClose, onDelete, children }: GenePanelReadFooterProps) {
  const { t } = useI18n();

  return (
    <SheetFooter className="border-t p-6 flex-row items-center justify-between sm:justify-between">
      {canManage ? (
        <Button type="button" variant="destructive" onClick={onDelete}>
          {t('admin.gene_panels.delete.action')}
        </Button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
        {children}
      </div>
    </SheetFooter>
  );
}
export default GenePanelReadFooter;
