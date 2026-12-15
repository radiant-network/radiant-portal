import { useState } from 'react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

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

const PUBLIC_TRACKS = {
  clinvar: publicFile('clinvar'),
  dgv: publicFile('dgv'),
  clinvar_sv: publicFile('clinvar_sv'),
  clingen_region: publicFile('clingen_region'),
};

const FAILED_PUBLIC_TRACKS = 'Public tracks could not be loaded. Please try again later.';
const CASE_TRACKS_FORBIDDEN = "Patient reads aren't shown. You don't have permission to download this case's files.";

function DialogWithTrigger({ context }: { context: IGVContext }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IGVDialog
        open={open}
        setOpen={setOpen}
        caseId={1}
        seqId={1}
        locus="1-1000-A-T"
        start={1000}
        chromosome="1"
        context={context}
        renderTrigger={handleOpen => (
          <button type="button" onClick={handleOpen}>
            Open IGV
          </button>
        )}
      />
      <Toaster />
    </>
  );
}

const renderDialog = (context: IGVContext) => renderWithProviders(<DialogWithTrigger context={context} />);

describe('IGVDialog', () => {
  it.each<{ context: IGVContext; shownPublicTracks: string[] }>([
    {
      context: 'cnv',
      shownPublicTracks: ['dgv', 'clinvar_sv', 'clingen_region_haploinsufficiency', 'clingen_region_triplosensitivity'],
    },
    { context: 'snv', shownPublicTracks: [] },
  ])(
    'shows the $context public tracks and a notice when the case tracks are forbidden',
    async ({ context, shownPublicTracks }) => {
      worker.use(
        http.get('*/api/:tenant/igv/public_tracks', () => HttpResponse.json(PUBLIC_TRACKS)),
        http.get('*/api/:tenant/igv/:caseId', () =>
          HttpResponse.json({ message: 'forbidden', status: 403 }, { status: 403 }),
        ),
      );

      const screen = await renderDialog(context);
      await screen.getByRole('button', { name: 'Open IGV' }).click();

      await expect.element(screen.getByRole('button', { name: 'Tracks' })).toBeVisible();
      await expect
        .element(screen.getByRole('status', { name: 'igv' }))
        .toHaveTextContent(JSON.stringify({ caseTracks: 0, publicTracks: shownPublicTracks }));
      await expect.element(screen.getByRole('status').filter({ hasText: CASE_TRACKS_FORBIDDEN })).toBeVisible();
      // The forbidden case tracks raise no toast
      await expect.element(screen.getByText(/could not be loaded/)).not.toBeInTheDocument();
    },
  );

  it.each([
    {
      caseTracksResponse: 'a 500',
      response: () => HttpResponse.json({ message: 'error', status: 500 }, { status: 500 }),
    },
    { caseTracksResponse: 'the case tracks', response: () => HttpResponse.json({ alignment: [] }) },
  ])('shows no forbidden notice when the case route answers $caseTracksResponse', async ({ response }) => {
    worker.use(
      http.get('*/api/:tenant/igv/public_tracks', () => HttpResponse.json(PUBLIC_TRACKS)),
      http.get('*/api/:tenant/igv/:caseId', response),
    );

    const screen = await renderDialog('cnv');
    await screen.getByRole('button', { name: 'Open IGV' }).click();

    await expect.element(screen.getByRole('button', { name: 'Tracks' })).toBeVisible();
    await expect.element(screen.getByText(CASE_TRACKS_FORBIDDEN)).not.toBeInTheDocument();
  });

  it('shows a toast and no stale public track when the refetch fails', async () => {
    let requests = 0;
    worker.use(
      http.get('*/api/:tenant/igv/public_tracks', () => {
        requests += 1;
        return requests === 1
          ? HttpResponse.json(PUBLIC_TRACKS)
          : HttpResponse.json({ message: 'error', status: 500 }, { status: 500 });
      }),
      http.get('*/api/:tenant/igv/:caseId', () => HttpResponse.json({ alignment: [] })),
    );

    const screen = await renderDialog('cnv');
    await screen.getByRole('button', { name: 'Open IGV' }).click();
    await expect.element(screen.getByRole('button', { name: 'Tracks' })).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await screen.getByRole('button', { name: 'Open IGV' }).click();

    await expect.element(screen.getByText(FAILED_PUBLIC_TRACKS)).toBeVisible();
    await expect
      .element(screen.getByRole('status', { name: 'igv' }))
      .toHaveTextContent(JSON.stringify({ caseTracks: 0, publicTracks: [] }));
    await expect.element(screen.getByRole('button', { name: 'Tracks' })).not.toBeInTheDocument();
  });
});
