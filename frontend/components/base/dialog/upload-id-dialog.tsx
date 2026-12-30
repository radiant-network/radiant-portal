import { useEffect, useMemo, useRef, useState } from 'react';
import { InfoIcon, Paperclip } from 'lucide-react';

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
  DialogTrigger,
} from '@/components/base/shadcn/dialog';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/base/shadcn/hover-card';
import { Input } from '@/components/base/shadcn/input';
import { Label } from '@/components/base/shadcn/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { Textarea } from '@/components/base/shadcn/textarea';
import { useI18n } from '@/components/hooks/i18n';
import { useDebounce } from '@/components/hooks/useDebounce';
import { thousandNumberFormat } from '@/components/lib/number-format';

export type UploadIdEntry = {
  entry: string;
  symbol: string;
  ensembl_gene_id: string;
};

export type UploadIdMatches = {
  matched: UploadIdEntry[];
  unmatched: string[];
};

const columnHelper = createAppColumnHelper<UploadIdEntry>();

const getMatchedColumns = (variant: string, t: any) =>
  [
    columnHelper.accessor('entry', {
      cell: info => info.getValue(),
      header: t(`common.upload_id.${variant}.submitted_identifier`),
    }),
    columnHelper.group({
      id: 'mapped_to',
      header: () => <span className="flex justify-center w-full">{t('common.upload_id.mapped_to')}</span>,
      columns: columnHelper.columns([
        columnHelper.accessor('ensembl_gene_id', {
          header: t(`common.upload_id.${variant}.omim_gene_id`),
          cell: info => info.getValue(),
        }),
        columnHelper.accessor('symbol', {
          header: t(`common.upload_id.${variant}.symbol`),
          cell: info => info.getValue(),
        }),
      ]),
    }),
  ] as TableColumnDef<UploadIdEntry, any>[];

const getUnmatchedColumns = (variant: string, t: any) =>
  [
    columnHelper.accessor('entry', {
      cell: info => info.getValue(),
      header: t(`common.upload_id.${variant}.submitted_identifier`),
    }),
  ] as TableColumnDef<UploadIdEntry, any>[];

const IDENTIFIER_SEPARATORS = /[\n,\r\t ]/;

function splitIdentifiers(value: string) {
  return value.split(IDENTIFIER_SEPARATORS).filter(identifier => !!identifier);
}

/**
 * Async function to read .txt, .csv and .tsv file
 */
async function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = e => {
      if (!e.target || typeof e.target.result !== 'string') {
        reject(new Error('Failed to read file content.'));
        return;
      }
      resolve(e.target.result);
    };

    reader.onerror = error => {
      reject(error);
    };

    reader.readAsText(file);
  });
}

type UploadIdDialogProps = {
  variant: string;
  trigger: React.ReactElement;
  /** Finds the genes of the identifiers. A gene submitted twice is returned once. */
  matchIdentifiers: (identifiers: string[]) => Promise<UploadIdMatches>;
  onSubmit: (matched: UploadIdEntry[]) => void;
  submitLabel?: string;
  defaultSummaryOpen?: boolean;
};

function UploadIdDialog({
  variant,
  trigger,
  matchIdentifiers,
  onSubmit,
  submitLabel,
  defaultSummaryOpen = false,
}: UploadIdDialogProps) {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);
  const [files, setFiles] = useState<File[]>([]);
  const [matched, setMatched] = useState<UploadIdEntry[]>([]);
  const [unmatched, setUnmatched] = useState<UploadIdEntry[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const matchedColumns = useMemo(() => getMatchedColumns(variant, t), [variant, t]);
  const unmatchedColumns = useMemo(() => getUnmatchedColumns(variant, t), [variant, t]);

  const debouncedValue = useDebounce(value, 500);
  const isMatching = isLoading || value !== debouncedValue;

  const onClear = () => {
    setUnmatched([]);
    setMatched([]);
    setValue('');
    setFiles([]);
    setIsLoading(false);
    setHasError(false);
  };

  useEffect(() => {
    if (!debouncedValue) {
      onClear();
      return;
    }

    let isStale = false;
    (async () => {
      setIsLoading(true);
      setHasError(false);
      try {
        const matches = await matchIdentifiers(splitIdentifiers(debouncedValue));
        if (isStale) return;
        setMatched(matches.matched);
        setUnmatched(matches.unmatched.map(entry => ({ entry, symbol: '', ensembl_gene_id: '' })));
      } catch {
        if (isStale) return;
        setMatched([]);
        setUnmatched([]);
        setHasError(true);
      } finally {
        if (!isStale) setIsLoading(false);
      }
    })();
    return () => {
      isStale = true;
    };
  }, [debouncedValue]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setIsLoading(true);
    const uploadedFiles = Array.from(e.target.files);

    try {
      const filesContent = await Promise.all(uploadedFiles.map(readFile));
      const result = filesContent
        .flatMap(
          content =>
            content
              .split(/[\n,\t]+/) // split on newlines, commas and tabs
              .map(entry => entry.trim()) // trim whitespace
              .map(entry => entry.replace(/^"+|"+$/g, '')), // remove surrounding quotes
        )
        .filter(entry => entry.length > 0); // remove empty strings

      setValue(result.join('\n'));
      setFiles(uploadedFiles);
    } catch (error) {
      console.error('Error processing files:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog onOpenChange={onClear}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent size="lg" variant="stickyBoth">
        <DialogHeader>
          <DialogTitle>{t(`common.upload_id.${variant}.dialog_title`)}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3 max-h-[80vh] overflow-y-auto">
          <div className="flex gap-2">
            <Label htmlFor="upload-id-textarea">{t('common.upload_id.input_label')}</Label>
            <HoverCard>
              <HoverCardTrigger asChild>
                <InfoIcon size={16} data-cy="upload-list-info" />
              </HoverCardTrigger>
              <HoverCardContent className="w-full" data-cy="upload-list-popover">
                <h4 className="font-semibold mb-3">{t(`common.upload_id.popover_title`)}</h4>
                <div className="flex gap-2 items-center">
                  <Label className="font-semibold">{t(`common.upload_id.popover_identifiers`)}</Label>
                  <span className="text-sm text-muted-foreground">
                    {t(`common.upload_id.${variant}.popover_identifiers_values`)}
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <Label className="font-semibold">{t(`common.upload_id.popover_separators`)}</Label>
                  <span className="text-sm text-muted-foreground">
                    {t(`common.upload_id.popover_separators_values`)}
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <Label className="font-semibold">{t(`common.upload_id.popover_file_formats`)}</Label>
                  <span className="text-sm text-muted-foreground">
                    {t(`common.upload_id.popover_file_formats_values`)}
                  </span>
                </div>
              </HoverCardContent>
            </HoverCard>
          </div>
          <Textarea
            id="upload-id-textarea"
            onChange={e => setValue(e.target.value)}
            placeholder={t(`common.upload_id.${variant}.input_placeholder`)}
            rows={5}
            value={value}
            className="flex-shrink-0"
          />
          <div className="flex gap-1">
            <>
              <Button
                loading={isLoading}
                variant="outline"
                onClick={() => fileInput?.current && fileInput.current.click()}
              >
                {t('common.upload_id.upload_a_file')}
              </Button>
              <Input
                id="file"
                type="file"
                ref={fileInput}
                accept=".txt,.csv,.tsv"
                className="hidden"
                multiple
                onChange={handleFileChange}
              />
            </>
            {(unmatched.length > 0 || matched.length > 0) && (
              <Button variant="ghost" onClick={onClear} data-cy="upload-list-clear">
                {t('common.upload_id.clear')}
              </Button>
            )}
          </div>
          {files.length > 0 && (
            <div className="flex flex-col gap-1">
              {files.map((file, index) => (
                <div key={index} className="flex items-center gap-1">
                  <Paperclip size={14} /> {file.name}
                </div>
              ))}
            </div>
          )}
          {hasError && (
            <p role="alert" className="text-sm text-destructive">
              {t('common.upload_id.error')}
            </p>
          )}
          {(unmatched.length > 0 || matched.length > 0) && (
            <div className="mt-6">
              <CollapsibleCard
                defaultOpen={defaultSummaryOpen}
                title={t('common.upload_id.summary_table', {
                  matched: thousandNumberFormat(matched.length),
                  unmatched: thousandNumberFormat(unmatched.length),
                })}
                cardClassName="py-4"
                cardHeaderClassName="px-4 !gap-0"
              >
                <div className="flex flex-col gap-3 mt-3">
                  <span>
                    {t('common.upload_id.resume', {
                      total: thousandNumberFormat(splitIdentifiers(value).length),
                      unique: thousandNumberFormat(matched.length),
                    })}
                  </span>
                  <Tabs defaultValue="matched">
                    <TabsList>
                      <TabsTrigger value="matched">
                        {t('common.upload_id.matched', {
                          total: thousandNumberFormat(matched.length),
                        })}
                      </TabsTrigger>
                      <TabsTrigger value="unmatched">
                        {t('common.upload_id.unmatched', {
                          total: thousandNumberFormat(unmatched.length),
                        })}
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="matched">
                      <DisplayTable data={matched} columns={matchedColumns} dataCy="matched-table" />
                    </TabsContent>
                    <TabsContent value="unmatched">
                      <DisplayTable data={unmatched} columns={unmatchedColumns} dataCy="unmatched-table" />
                    </TabsContent>
                  </Tabs>
                </div>
              </CollapsibleCard>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" data-cy="upload-list-cancel">
              {t('common.actions.cancel')}
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              data-cy="upload-list-submit"
              disabled={matched.length === 0 || isMatching}
              onClick={() => onSubmit(matched)}
            >
              {submitLabel ?? t('common.actions.upload')}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export default UploadIdDialog;
