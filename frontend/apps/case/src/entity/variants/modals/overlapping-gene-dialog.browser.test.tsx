import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CNVGeneOverlap, GermlineCNVOccurrence } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import OverlappingGeneDialog from './overlapping-gene-dialog';

const gene = (symbol: string, values: Partial<CNVGeneOverlap>) =>
  ({ gene_id: `ENSG-${symbol}`, symbol, cytoband: [], tenant_gene_panels: [], ...values }) as CNVGeneOverlap;

const GENES = [
  gene('GENEA', {
    gene_length: 1000,
    nb_overlap_bases: 300,
    nb_exons: 2,
    overlapping_gene_percent: 20,
    overlapping_cnv_percent: 10,
    overlap_type: 'partial',
  }),
  gene('GENEB', {
    gene_length: 3000,
    nb_overlap_bases: 100,
    nb_exons: 2,
    overlapping_gene_percent: 5,
    overlapping_cnv_percent: 50,
    overlap_type: 'full_cnv',
  }),
  gene('GENEC', {
    gene_length: 2000,
    nb_overlap_bases: 200,
    nb_exons: 5,
    overlapping_gene_percent: 40,
    overlapping_cnv_percent: 30,
    overlap_type: 'full_gene',
  }),
];

const OCCURRENCE = {
  cnv_id: 'cnv-1',
  task_id: 1,
  type: 'GAIN',
  chromosome: '22',
  start: 23709336,
  end: 23719924,
  length: 10588,
} as GermlineCNVOccurrence;

beforeEach(() => {
  worker.use(
    http.get('*/api/users/preferences/:key', () => new HttpResponse(null, { status: 404 })),
    http.post('*/api/users/preferences/:key', () => HttpResponse.json({})),
  );
});

async function openDialog() {
  const screen = await renderWithProviders(
    <OverlappingGeneDialog occurrence={OCCURRENCE} fetchGenesOverlap={async () => GENES}>
      <button type="button">Open</button>
    </OverlappingGeneDialog>,
    { path: '/case/:caseId', initialEntry: '/case/1?seq_id=2' },
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  await expect.element(page.getByText('GENEC', { exact: true })).toBeInTheDocument();
  return screen;
}

const symbols = () =>
  Array.from(document.querySelectorAll('#overlapping-genes-table tbody tr')).map(row =>
    row.querySelector('td')?.textContent?.trim(),
  );

async function sortBy(label: string) {
  const header = Array.from(document.querySelectorAll<HTMLElement>('#overlapping-genes-table thead th')).find(th =>
    th.textContent?.trim().startsWith(label),
  )!;
  header.querySelector<HTMLButtonElement>('button[aria-label^="Sort"]')!.focus();
  await userEvent.keyboard('{Enter}');
}

describe('Overlapping gene dialog sort', () => {
  it.each([
    ['Length', ['GENEB', 'GENEC', 'GENEA'], ['GENEA', 'GENEC', 'GENEB']],
    ['# Bases', ['GENEA', 'GENEC', 'GENEB'], ['GENEB', 'GENEC', 'GENEA']],
    ['# Exons', ['GENEC', 'GENEA', 'GENEB'], ['GENEA', 'GENEB', 'GENEC']],
    ['% Gene', ['GENEC', 'GENEA', 'GENEB'], ['GENEB', 'GENEA', 'GENEC']],
    ['% CNV', ['GENEB', 'GENEC', 'GENEA'], ['GENEA', 'GENEC', 'GENEB']],
  ])('sorts the rows by %s, descending then ascending', async (label, descending, ascending) => {
    await openDialog();

    await sortBy(label);
    await expect.poll(symbols).toEqual(descending);
    await sortBy(label);
    await expect.poll(symbols).toEqual(ascending);
  });

  it('sorts the rows by Type, ascending then descending', async () => {
    await openDialog();

    await sortBy('Type');
    await expect.poll(symbols).toEqual(['GENEB', 'GENEC', 'GENEA']);
    await sortBy('Type');
    await expect.poll(symbols).toEqual(['GENEA', 'GENEC', 'GENEB']);
  });

  it('sorts on a second column within the ties of the first', async () => {
    await openDialog();

    await sortBy('# Exons');
    await sortBy('Length');

    await expect.poll(symbols).toEqual(['GENEC', 'GENEB', 'GENEA']);
  });
});
