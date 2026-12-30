import { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';

import type { GenePanelDetail } from '@/api/api';
import { Alert, AlertDescription } from '@/components/base/shadcn/alert';
import { Badge } from '@/components/base/shadcn/badge';
import { Button } from '@/components/base/shadcn/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/base/shadcn/dialog';
import { Label } from '@/components/base/shadcn/label';
import { Textarea } from '@/components/base/shadcn/textarea';
import { useI18n } from '@/components/hooks/i18n';
import { thousandNumberFormat } from '@/components/lib/number-format';

import GenePanelChanges from './gene-panel-changes';
import { type GeneRef, REMOVED_GENES_WARNING } from './gene-panels-utils';

type GenePanelPublishDialogProps = {
  panel: GenePanelDetail;
  geneCount: number;
  added: GeneRef[];
  removed: GeneRef[];
  /** Held by the caller: it outlives the dialog, which closes when someone else published a version. */
  note: string;
  onNoteChange: (note: string) => void;
  onClose: () => void;
  onPublish: () => Promise<void>;
};

function GenePanelPublishDialog({
  panel,
  geneCount,
  added,
  removed,
  note,
  onNoteChange,
  onClose,
  onPublish,
}: GenePanelPublishDialogProps) {
  const { t } = useI18n();
  const noteId = useId();
  const [hasNoteError, setHasNoteError] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const nextVersion = panel.version + 1;

  const renderVersion = (version: number, count: number, variant: 'secondary' | 'default') => (
    <span className="flex items-center gap-2">
      <Badge variant={variant}>v{version}</Badge>
      <span className="text-muted-foreground">
        {t('admin.gene_panels.genes.total', { count, value: thousandNumberFormat(count) })}
      </span>
    </span>
  );

  const handlePublish = async () => {
    if (!note.trim()) {
      setHasNoteError(true);
      return;
    }
    setIsPublishing(true);
    await onPublish();
    setIsPublishing(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('admin.gene_panels.publish.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold">{panel.code}</span>
            {panel.version > 0 && (
              <>
                {renderVersion(panel.version, panel.gene_count, 'secondary')}
                <ArrowRight className="size-4" />
              </>
            )}
            {renderVersion(nextVersion, geneCount, 'default')}
          </div>
          {removed.length >= REMOVED_GENES_WARNING && (
            <Alert variant="warning" bordered>
              <AlertDescription>
                {t('admin.gene_panels.publish.removed_warning', {
                  count: removed.length,
                  value: thousandNumberFormat(removed.length),
                })}
              </AlertDescription>
            </Alert>
          )}
          <GenePanelChanges added={added} removed={removed} />
          <div className="space-y-2">
            <Label htmlFor={noteId}>{t('admin.gene_panels.publish.note')}</Label>
            <Textarea
              id={noteId}
              rows={2}
              value={note}
              required
              aria-invalid={hasNoteError}
              aria-describedby={hasNoteError ? `${noteId}-error` : undefined}
              placeholder={t('admin.gene_panels.publish.note_placeholder')}
              onChange={event => {
                onNoteChange(event.target.value);
                setHasNoteError(false);
              }}
            />
            {hasNoteError && (
              <p id={`${noteId}-error`} className="text-sm text-destructive">
                {t('admin.gene_panels.publish.note_required')}
              </p>
            )}
          </div>
          {panel.version > 0 && (
            <Alert variant="info" bordered>
              <AlertDescription>{t('admin.gene_panels.publish.history', { version: panel.version })}</AlertDescription>
            </Alert>
          )}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="button" disabled={isPublishing} onClick={handlePublish}>
            {t('admin.gene_panels.publish.submit', { version: nextVersion })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export default GenePanelPublishDialog;
