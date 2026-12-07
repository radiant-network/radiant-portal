import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import type { CaseTrack } from './case-tracks';
import IGVDialog from './igv-dialog';
import type { PublicTrack } from './public-tracks';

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

const renderDialog = () =>
  renderWithProviders(
    <IGVDialog
      open
      setOpen={() => {}}
      caseId={1}
      seqId={1}
      locus="1-1000-A-T"
      start={1000}
      chromosome="1"
      context="cnv"
    />,
  );

describe('IGVDialog', () => {
  it('shows the public tracks when the case tracks are forbidden', async () => {
    worker.use(
      http.get('*/api/:tenant/igv/public_tracks', () =>
        HttpResponse.json({
          dgv: publicFile('dgv'),
          clinvar_sv: publicFile('clinvar_sv'),
          clingen_region: publicFile('clingen_region'),
        }),
      ),
      http.get('*/api/:tenant/igv/:caseId', () =>
        HttpResponse.json({ message: 'forbidden', status: 403 }, { status: 403 }),
      ),
    );

    const screen = await renderDialog();

    await expect.element(screen.getByRole('button', { name: 'Tracks' })).toBeVisible();
    await expect.element(screen.getByRole('status', { name: 'igv' })).toHaveTextContent(
      JSON.stringify({
        caseTracks: 0,
        publicTracks: ['dgv', 'clinvar_sv', 'clingen_region_haploinsufficiency', 'clingen_region_triplosensitivity'],
      }),
    );
  });
});
