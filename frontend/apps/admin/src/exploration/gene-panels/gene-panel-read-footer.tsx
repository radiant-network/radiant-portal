import { Button } from '@/components/base/shadcn/button';
import { SheetFooter } from '@/components/base/shadcn/sheet';
import { useI18n } from '@/components/hooks/i18n';

type GenePanelReadFooterProps = {
  onClose: () => void;
};

function GenePanelReadFooter({ onClose }: GenePanelReadFooterProps) {
  const { t } = useI18n();

  return (
    <SheetFooter className="border-t p-6 flex-row items-center justify-end sm:justify-end">
      <Button type="button" variant="outline" onClick={onClose}>
        {t('common.close')}
      </Button>
    </SheetFooter>
  );
}
export default GenePanelReadFooter;
