import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/base/shadcn/sonner';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import type { CaseTrack } from './case-tracks';
import IGVDialog from './igv-dialog';
import type { PublicTrack } from './public-tracks';
import type { IGVContext } from './types';

// igv.js loads each track file over the network: the test checks only the tracks the dialog passes to it.
vi.mock('./igv', () => ({
  default: ({ tracks, publicTracks }: { tracks: CaseTrack[]; publicTracks: PublicTrack[] }) => (
    <output aria-label="igv">
      {JSON.stringify({ caseTracks: tracks.length, publicTracks: publicTracks.map(({ id }) => id) })}
    </output>
  ),
}));

const publicFile = (file: string) => ({
  url: `https://tracks/${file}`,
  urlExpireAt: 1,
  indexURL: `https://tracks/${file}.tbi`,
  indexURLExpireAt: 1,
});

const publicTracksResponse = () =>
  HttpResponse.json({
    clinvar: publicFile('clinvar'),
    dgv: publicFile('dgv'),
    clinvar_sv: publicFile('clinvar_sv'),
    clingen_region: publicFile('clingen_region'),
  });

const forbiddenCaseTracks = http.get('*/api/:tenant/igv/:caseId', () =>
  HttpResponse.json({ message: 'forbidden', status: 403 }, { status: 403 }),
);

const renderDialog = (context: IGVContext) =>
  renderWithProviders(
    <>
      <IGVDialog
        open
        setOpen={() => {}}
        caseId={1}
        seqId={1}
        locus="1-1000-A-T"
        start={1000}
        chromosome="1"
        context={context}
      />
      <Toaster />
    </>,
  );

describe('IGVDialog', () => {
  it.each<{ context: IGVContext; shownPublicTracks: string[] }>([
    {
      context: 'cnv',
      shownPublicTracks: ['dgv', 'clinvar_sv', 'clingen_region_haploinsufficiency', 'clingen_region_triplosensitivity'],
    },
    { context: 'snv', shownPublicTracks: [] },
  ])('shows the $context public tracks when the case tracks are forbidden', async ({ context, shownPublicTracks }) => {
    worker.use(http.get('*/api/:tenant/igv/public_tracks', publicTracksResponse), forbiddenCaseTracks);

    const screen = await renderDialog(context);

    await expect.element(screen.getByRole('button', { name: 'Tracks' })).toBeVisible();
    await expect
      .element(screen.getByRole('status', { name: 'igv' }))
      .toHaveTextContent(JSON.stringify({ caseTracks: 0, publicTracks: shownPublicTracks }));
  });

  it('drops the previous public tracks and shows a toast when their refetch fails', async () => {
    worker.use(http.get('*/api/:tenant/igv/public_tracks', publicTracksResponse), forbiddenCaseTracks);
    const firstOpening = await renderDialog('cnv');
    await expect.element(firstOpening.getByRole('button', { name: 'Tracks' })).toBeVisible();
    await firstOpening.unmount();

    worker.use(
      http.get('*/api/:tenant/igv/public_tracks', () =>
        HttpResponse.json({ message: 'error', status: 500 }, { status: 500 }),
      ),
    );
    const screen = await renderDialog('cnv');

    await expect.element(screen.getByText('Public tracks could not be loaded')).toBeVisible();
    await expect
      .element(screen.getByRole('status', { name: 'igv' }))
      .toHaveTextContent(JSON.stringify({ caseTracks: 0, publicTracks: [] }));
    await expect.element(screen.getByRole('button', { name: 'Tracks' })).not.toBeInTheDocument();
  });
});
