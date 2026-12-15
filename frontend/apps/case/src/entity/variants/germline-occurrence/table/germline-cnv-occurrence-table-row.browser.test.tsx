import type { ComponentType, ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { GermlineCNVOccurrence } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { worker } from '@/components/tests/setup-browser';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { CNVProfileProvider } from '../cnv-profile/cnv-profile-dialog';

import { getGermlineCNVOccurrenceColumns } from './germline-cnv-occurrence-table-settings';

const COLUMNS = [
  'symbol',
  'cytoband',
  'nb_snv',
  'name',
  'clingen',
  'chromosome',
  'start',
  'end',
  'type',
  'length',
  'cn',
  'gnomad_sf',
  'gnomad_af',
  'gnomad_ac',
  'gnomad_sc',
  'nb_genes',
  'calls',
  'filter',
  'quality',
  'bc',
  'pe',
];

const OCCURRENCE = {
  cnv_id: 'cnv-1',
  name: 'DRAGEN:GAIN:chr22:23709336-23719924',
  symbol: ['GUSBP11', 'GUSBP11'],
  cytoband: ['q11.23'],
  nb_snv: 12,
  chromosome: '22',
  start: 23709335,
  end: 23719924,
  type: 'GAIN',
  length: 10589,
  cn: 3,
  gnomad_sf: 0.000349,
  gnomad_af: 0.000206,
  gnomad_ac: 26,
  gnomad_sc: 22,
  nb_genes: 2,
  calls: [-1, 1],
  filter: 'PASS',
  quality: 36.4,
  bc: 9,
  pe: [629],
} as GermlineCNVOccurrence;

const EMPTY_OCCURRENCE = {
  cnv_id: 'cnv-2',
  name: 'DRAGEN:LOSS:chr1:1-500',
  chromosome: '1',
  start: 1,
  end: 500,
  type: 'LOSS',
  length: 500,
} as GermlineCNVOccurrence;

function renderRows(wrapper?: ComponentType<{ children: ReactNode }>) {
  return renderTableRows(
    getGermlineCNVOccurrenceColumns({ t: i18n.getFixedT('en') }),
    [OCCURRENCE, EMPTY_OCCURRENCE],
    COLUMNS,
    { path: '/case/entity/:caseId', initialEntry: '/case/entity/1?seq_id=1', wrapper },
  );
}

function WithCNVProfile({ children }: { children: ReactNode }) {
  return (
    <CNVProfileProvider caseId={1} seqId={1} taskId={10} experimentalStrategy="wgs">
      {children}
    </CNVProfileProvider>
  );
}

describe('Germline CNV occurrence table row', () => {
  it.each([
    ['nb_snv', '12'],
    ['chromosome', '22'],
    ['start', '23,709,335'],
    ['end', '23,719,924'],
    ['type', 'GAIN'],
    ['length', '10.6 kb'],
    ['cn', '3'],
    ['gnomad_sf', '3.49e-4'],
    ['gnomad_af', '2.06e-4'],
    ['gnomad_ac', '26'],
    ['gnomad_sc', '22'],
    ['filter', 'PASS'],
    ['quality', '36'],
    ['bc', '9'],
    ['pe', '629'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['symbol', 'GUSBP11, GUSBP11'],
    ['cytoband', 'q11.23'],
    ['nb_genes', '2'],
  ])('opens the overlapping genes from %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByRole('button', { name: text, exact: true })).toBeInTheDocument();
  });

  it('links the variant to Franklin', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'name').getByRole('link', { name: 'DRAGEN:GAIN:chr22:23709336-23719924' }))
      .toHaveAttribute('href', 'https://franklin.genoox.com/clinical-db/variant/sv/chr22-23709335-23719924-DUP-HG38');
  });

  it('links the region to ClinGen', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'clingen').getByRole('link', { name: 'Open in ClinGen (new tab)' }))
      .toHaveAttribute(
        'href',
        'https://search.clinicalgenome.org/kb/regions?page=1&type=GRCh38&region=chr22%3A23709335-23719924&size=25&search=',
      );
  });

  it('shows a red dot when the gnomAD SF is under 1%', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'gnomad_sf')).toBeInTheDocument();
    expect(cellOf(screen, 'gnomad_sf').element().querySelector('.bg-red-500')).not.toBeNull();
  });

  it('shows each call of the genotype', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'calls').getByText('-1', { exact: true })).toBeInTheDocument();
    await expect.element(cellOf(screen, 'calls').getByText('1', { exact: true })).toBeInTheDocument();
  });

  it.each([
    'symbol',
    'cytoband',
    'nb_snv',
    'cn',
    'gnomad_sf',
    'gnomad_af',
    'nb_genes',
    'calls',
    'filter',
    'quality',
    'pe',
  ])('shows the empty-value marker in %s when the CNV has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});

describe('Germline CNV occurrence table row, with the CNV profile available', () => {
  const CNV_API = '*/api/:tenant/occurrences/germline/cnv/:caseId/:seqId/:taskId';

  it.each([
    ['symbol', 'GUSBP11, GUSBP11'],
    ['cytoband', 'q11.23'],
    ['name', 'DRAGEN:GAIN:chr22:23709336-23719924'],
  ])('opens the CNV profile from %s', async (id, text) => {
    worker.use(http.get(`${CNV_API}/profile`, () => new HttpResponse(null, { status: 404 })));
    const screen = await renderRows(WithCNVProfile);

    await userEvent.click(cellOf(screen, id).getByRole('button', { name: text, exact: true }));

    await expect.element(page.getByRole('dialog', { name: 'CNV profile' })).toBeVisible();
  });

  it('opens the overlapping genes from # Genes', async () => {
    worker.use(http.get(`${CNV_API}/:cnvId/genes_overlap`, () => HttpResponse.json([])));
    const screen = await renderRows(WithCNVProfile);

    await userEvent.click(cellOf(screen, 'nb_genes').getByRole('button', { name: '2', exact: true }));

    await expect
      .element(page.getByRole('dialog', { name: /^Overlapping Genes with CNV GAIN:chr22:23709335-23719924/ }))
      .toBeVisible();
  });
});
