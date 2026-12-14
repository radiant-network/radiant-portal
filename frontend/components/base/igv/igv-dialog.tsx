import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { CircleAlert } from 'lucide-react';
import { toast } from 'sonner';
import useSWR from 'swr';

import type { IGVPublicTrack, IGVTracks } from '@/api/api';
import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/components/base/shadcn/alert';
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/base/shadcn/dialog';
import { Spinner } from '@/components/base/spinner';
import { useI18n } from '@/components/hooks/i18n';
import { useTenant } from '@/components/hooks/use-tenant';
import { igvApi } from '@/utils/api';

import { buildCaseTracks } from './case-tracks';
import IGV from './igv';
import { IGV_TOAST_CLASS_NAME } from './igv-toast';
import IGVTracksMenu from './igv-tracks-menu';
import { buildPublicTracks, type PublicTrackId } from './public-tracks';
import type { IGVContext } from './types';

type IGVDialogProps = {
  open: boolean;
  setOpen: (value: boolean) => void;
  caseId: number;
  seqId: number;
  locus: string;
  start: number;
  end?: number;
  chromosome: string;
  context: IGVContext;
  renderTrigger?: (handleOpen: () => void) => ReactNode;
};

const fetchIGVForCaseId = async ({ caseId }: { caseId: number }, tenant: string) =>
  igvApi.getIGV(tenant, caseId.toString()).then(response => response.data);

const fetchIGVPublicTracks = async (tenant: string) =>
  igvApi.getIGVPublicTracks(tenant).then(response => response.data);

const IGV_FETCH_OPTIONS = {
  revalidateOnFocus: false,
  revalidateOnMount: false,
  shouldRetryOnError: false,
};

const FAILED_PUBLIC_TRACKS_TOAST_ID = 'igv-failed-public-tracks';

const IGVDialog = ({
  caseId,
  seqId,
  locus,
  start,
  end,
  chromosome,
  context,
  open,
  setOpen,
  renderTrigger,
}: IGVDialogProps) => {
  const { t } = useI18n();
  const { tenant } = useTenant();
  const fetchIGV = useSWR<IGVTracks>(
    {
      key: `igv-${caseId}-${seqId}-${locus}`,
      caseId: caseId,
    },
    ({ caseId }: { caseId: number }) => fetchIGVForCaseId({ caseId }, tenant),
    IGV_FETCH_OPTIONS,
  );
  // A user who cannot download the case files still gets the public tracks.
  const fetchPublicTracks = useSWR<Record<string, IGVPublicTrack>>(
    `igv-public-tracks-${tenant}`,
    () => fetchIGVPublicTracks(tenant),
    IGV_FETCH_OPTIONS,
  );

  // Back to the defaults at each opening.
  const [shownPublicTrackIds, setShownPublicTrackIds] = useState<PublicTrackId[]>();

  const caseTracksForbidden = isAxiosError(fetchIGV.error) && fetchIGV.error.response?.status === 403;
  const caseTracks = useMemo(() => buildCaseTracks(fetchIGV.data), [fetchIGV.data]);
  // On a failed refetch SWR keeps the previous response, whose presigned URLs may have expired.
  const publicTracksData = fetchPublicTracks.error ? undefined : fetchPublicTracks.data;
  const publicTrackOptions = useMemo(
    () => buildPublicTracks(context, publicTracksData, id => t(`variant.igv.public_tracks.${id}`)),
    [context, publicTracksData, t],
  );
  const shownIds = useMemo(
    () =>
      shownPublicTrackIds ??
      publicTrackOptions.filter(({ shownByDefault }) => shownByDefault).map(({ track }) => track.id),
    [shownPublicTrackIds, publicTrackOptions],
  );
  const publicTracks = useMemo(
    () => publicTrackOptions.map(({ track }) => track).filter(track => shownIds.includes(track.id)),
    [publicTrackOptions, shownIds],
  );

  useEffect(() => {
    if (open) {
      setShownPublicTrackIds(undefined);
      fetchIGV.mutate();
      fetchPublicTracks.mutate();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !fetchPublicTracks.error) return;
    toast.error(t('variant.igv.public_tracks.failed'), {
      id: FAILED_PUBLIC_TRACKS_TOAST_ID,
      className: IGV_TOAST_CLASS_NAME,
    });
  }, [open, fetchPublicTracks.error, t]);

  const handlePublicTrackShownChange = (id: PublicTrackId, shown: boolean) =>
    setShownPublicTrackIds(shown ? [...shownIds, id] : shownIds.filter(shownId => shownId !== id));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {renderTrigger?.(() => setOpen(true))}
      <DialogContent
        size="full"
        variant="stickyHeader"
        // The toasts of IGV sit outside the dialog: closing one must not close it.
        onInteractOutside={event => {
          if ((event.target as Element | null)?.closest('[data-sonner-toaster]')) event.preventDefault();
        }}
      >
        {/* The cached response of an earlier opening may hold expired URLs: IGV waits for the refetch. */}
        {fetchIGV.isValidating || fetchPublicTracks.isValidating ? (
          <DialogBody className="flex items-center justify-center">
            <Spinner size={32} />
          </DialogBody>
        ) : (
          <div>
            <DialogHeader>
              <div className="flex items-center gap-4">
                <DialogTitle>{t('variant.igv.title')}</DialogTitle>
                {publicTrackOptions.length > 0 && (
                  <IGVTracksMenu
                    tracks={publicTrackOptions.map(({ track }) => track)}
                    shownTrackIds={shownIds}
                    onShownChange={handlePublicTrackShownChange}
                  />
                )}
              </div>
            </DialogHeader>
            <DialogBody className="relative max-h-[85vh] overflow-y-auto">
              {caseTracksForbidden && (
                <Alert variant="info" bordered role="status" className="mb-4">
                  <AlertIcon aria-hidden="true">
                    <CircleAlert />
                  </AlertIcon>
                  <AlertContent>
                    <AlertDescription>{t('variant.igv.case_tracks_forbidden')}</AlertDescription>
                  </AlertContent>
                </Alert>
              )}
              <IGV
                tracks={caseTracks}
                context={context}
                publicTracks={publicTracks}
                onPublicTrackRemoved={id => handlePublicTrackShownChange(id, false)}
                locus={formatLocus(start, chromosome, 100, end)}
              />
            </DialogBody>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export const formatLocus = (start: number, chromosome: string, bound?: number, end?: number) =>
  `chr${chromosome}:${bound ? `${start - bound}-${end ? end + bound : start + bound}` : start}`;

export default IGVDialog;
