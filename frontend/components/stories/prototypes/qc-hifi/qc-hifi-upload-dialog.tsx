import { useMemo, useState } from 'react';

import CollapsibleCard from '@/components/base/cards/collapsible-card';
import { createAppColumnHelper, type TableColumnDef } from '@/components/base/data-table/data-table';
import DisplayTable from '@/components/base/data-table/display-table';
import { Button } from '@/components/base/shadcn/button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/base/shadcn/dialog';
import { Label } from '@/components/base/shadcn/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { Textarea } from '@/components/base/shadcn/textarea';
import { useI18n } from '@/components/hooks/i18n';

/** Matched: in this analysis. Unmatched: anything else, typos included, as in the shared Upload ID dialog. */
export type UploadedList = { entries: string[]; matched: string[]; unmatched: string[] };

export type UploadTab = 'matched' | 'unmatched';

type Entry = { entry: string };

const columnHelper = createAppColumnHelper<Entry>();

type UploadDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysisGenes: string[];
  initialValue: string;
  initialTab?: UploadTab;
  onApply: (list: UploadedList) => void;
};

function matchEntries(value: string, analysisGenes: string[]): UploadedList {
  const inSample = new Map(analysisGenes.map(gene => [gene.toLowerCase(), gene]));
  const entries = [...new Set(value.split(/[\n,\r ]/).filter(Boolean))];
  const matched = entries.flatMap(entry => inSample.get(entry.toLowerCase()) ?? []);
  return {
    entries,
    matched: [...new Set(matched)],
    unmatched: entries.filter(entry => !inSample.has(entry.toLowerCase())),
  };
}

// TODO: stand-in for the Upload ID facet dialog. The shared dialog matches against every known gene (gene search
// API); QC needs it to match against the sample's genes instead.
function UploadDialog({ open, onOpenChange, analysisGenes, initialValue, initialTab, onApply }: UploadDialogProps) {
  const { t } = useI18n();
  const [value, setValue] = useState(initialValue);
  const result = useMemo(() => matchEntries(value, analysisGenes), [value, analysisGenes]);
  const columns = useMemo(
    () =>
      [
        columnHelper.accessor('entry', {
          header: t('common.upload_id.symbol.submitted_identifier'),
          cell: info => info.getValue(),
        }),
      ] as TableColumnDef<Entry, any>[],
    [t],
  );
  const hasEntries = result.entries.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" variant="stickyBoth">
        <DialogHeader>
          <DialogTitle>{t('common.upload_id.symbol.dialog_title')}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3 max-h-[80vh] overflow-y-auto">
          <Label htmlFor="qc-upload-textarea">{t('common.upload_id.input_label')}</Label>
          <Textarea
            id="qc-upload-textarea"
            onChange={event => setValue(event.target.value)}
            placeholder={t('common.upload_id.symbol.input_placeholder')}
            rows={5}
            value={value}
            className="flex-shrink-0"
          />
          <div className="flex gap-1">
            <Button variant="outline" disabled>
              {t('common.upload_id.upload_a_file')}
            </Button>
            {hasEntries && (
              <Button variant="ghost" onClick={() => setValue('')}>
                {t('common.upload_id.clear')}
              </Button>
            )}
          </div>
          {hasEntries && (
            <div className="mt-6">
              <CollapsibleCard
                title={t('common.upload_id.summary_table', {
                  matched: result.matched.length,
                  unmatched: result.unmatched.length,
                })}
                defaultOpen={initialTab !== undefined}
                cardClassName="py-4"
                cardHeaderClassName="px-4 !gap-0"
              >
                <Tabs defaultValue={initialTab ?? 'matched'} className="mt-3">
                  <TabsList>
                    <TabsTrigger value="matched">
                      {t('common.upload_id.matched', { total: result.matched.length })}
                    </TabsTrigger>
                    <TabsTrigger value="unmatched">
                      {t('common.upload_id.unmatched', { total: result.unmatched.length })}
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="matched">
                    <DisplayTable data={result.matched.map(entry => ({ entry }))} columns={columns} />
                  </TabsContent>
                  <TabsContent value="unmatched">
                    <DisplayTable data={result.unmatched.map(entry => ({ entry }))} columns={columns} />
                  </TabsContent>
                </Tabs>
              </CollapsibleCard>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t('common.actions.cancel')}</Button>
          </DialogClose>
          <Button
            disabled={result.matched.length === 0}
            onClick={() => {
              onApply(result);
              onOpenChange(false);
            }}
          >
            {t('common.actions.upload')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default UploadDialog;
