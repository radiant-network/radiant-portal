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

import { useQcCopy } from './qc-hifi-copy';

export type UploadedList = { entries: string[]; inAnalysis: string[]; notInAnalysis: string[]; unknown: string[] };

export type UploadTab = 'in' | 'out' | 'unknown';

type Entry = { entry: string };

const columnHelper = createAppColumnHelper<Entry>();

type UploadDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysisGenes: string[];
  knownGenes: Set<string>;
  initialValue: string;
  initialTab?: UploadTab;
  onApply: (list: UploadedList) => void;
};

function matchEntries(value: string, analysisGenes: string[], knownGenes: Set<string>): UploadedList {
  const inSample = new Map(analysisGenes.map(gene => [gene.toLowerCase(), gene]));
  const known = new Set([...knownGenes].map(gene => gene.toLowerCase()));
  const entries = [...new Set(value.split(/[\n,\r ]/).filter(Boolean))];
  const inAnalysis = entries.flatMap(entry => inSample.get(entry.toLowerCase()) ?? []);
  const missing = entries.filter(entry => !inSample.has(entry.toLowerCase()));
  return {
    entries,
    inAnalysis: [...new Set(inAnalysis)],
    notInAnalysis: missing.filter(entry => known.has(entry.toLowerCase())),
    unknown: missing.filter(entry => !known.has(entry.toLowerCase())),
  };
}

// TODO: stand-in for the Upload ID facet dialog, which is bound to the gene search API and the query builder
function UploadDialog({
  open,
  onOpenChange,
  analysisGenes,
  knownGenes,
  initialValue,
  initialTab,
  onApply,
}: UploadDialogProps) {
  const { t } = useI18n();
  const { c } = useQcCopy();
  const [value, setValue] = useState(initialValue);
  const result = useMemo(() => matchEntries(value, analysisGenes, knownGenes), [value, analysisGenes, knownGenes]);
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
                  matched: result.inAnalysis.length,
                  unmatched: result.notInAnalysis.length + result.unknown.length,
                })}
                defaultOpen={initialTab !== undefined}
                cardClassName="py-4"
                cardHeaderClassName="px-4 !gap-0"
              >
                <Tabs defaultValue={initialTab ?? 'in'} className="mt-3">
                  <TabsList>
                    <TabsTrigger value="in">{c('upload.in_analysis', { total: result.inAnalysis.length })}</TabsTrigger>
                    <TabsTrigger value="out">
                      {c('upload.not_in_analysis', { total: result.notInAnalysis.length })}
                    </TabsTrigger>
                    <TabsTrigger value="unknown">{c('upload.unknown', { total: result.unknown.length })}</TabsTrigger>
                  </TabsList>
                  <TabsContent value="in">
                    <DisplayTable data={result.inAnalysis.map(entry => ({ entry }))} columns={columns} />
                  </TabsContent>
                  <TabsContent value="out">
                    <DisplayTable data={result.notInAnalysis.map(entry => ({ entry }))} columns={columns} />
                  </TabsContent>
                  <TabsContent value="unknown">
                    <DisplayTable data={result.unknown.map(entry => ({ entry }))} columns={columns} />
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
            disabled={result.inAnalysis.length === 0}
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
