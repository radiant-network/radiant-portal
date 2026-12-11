import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CNVGeneOverlap } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getCNVOverlappingGenesColumns } from './germline-cnv-overlapping-gene-table-settings';

const COLUMNS = [
  'symbol',
  'refseq_transcript_id',
  'cytoband',
  'clingen',
  'gene_length',
  'nb_overlap_bases',
  'nb_exons',
  'overlapping_gene_percent',
  'overlapping_cnv_percent',
  'overlap_type',
];

const GENE = {
  gene_id: 'ENSG00000228315',
  symbol: 'GUSBP11',
  refseq_transcript_id: 'NR_027413.1',
  cytoband: ['q11.23'],
  gene_length: 57420,
  nb_overlap_bases: 7960,
  nb_exons: 4,
  overlapping_gene_percent: 13.86,
  overlapping_cnv_percent: 75.1677,
  overlap_type: 'partial',
  tenant_gene_panels: [],
} as CNVGeneOverlap;

const EMPTY_GENE = {
  gene_id: 'ENSG00000000001',
  symbol: 'EMPTY1',
  cytoband: [],
  gene_length: 500,
  nb_overlap_bases: 500,
  tenant_gene_panels: [],
} as unknown as CNVGeneOverlap;

function renderRows(language = 'en') {
  return renderTableRows(getCNVOverlappingGenesColumns(i18n.getFixedT(language)), [GENE, EMPTY_GENE], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Germline CNV overlapping gene table row', () => {
  it.each([
    ['refseq_transcript_id', 'NR_027413.1'],
    ['cytoband', 'q11.23'],
    ['gene_length', '57.4 kb'],
    ['nb_overlap_bases', '8.0 kb'],
    ['nb_exons', '4'],
    ['overlapping_gene_percent', '14'],
    ['overlapping_cnv_percent', '75.17'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('shows a length under 1 kb in base pairs', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'gene_length', 1).getByText('500 bp', { exact: true })).toBeInTheDocument();
  });

  it('links the gene to OMIM', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'symbol').getByRole('link', { name: 'GUSBP11' }))
      .toHaveAttribute(
        'href',
        'https://www.omim.org/search?index=entry&start=1&limit=10&sort=score+desc%2C+prefix_sort+desc&search=GUSBP11',
      );
  });

  it('links the gene to ClinGen', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'clingen').getByRole('link'))
      .toHaveAttribute('href', 'https://search.clinicalgenome.org/kb/genes?search=GUSBP11');
  });

  it.each([
    ['en', 'Gene overlaps the CNV'],
    ['fr', 'Gène recoupe le CNV à une de ses extrémités'],
  ])('shows the overlap type as an icon with its label in a tooltip (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const trigger = cellOf(screen, 'overlap_type').getByRole('button');

    await userEvent.hover(trigger);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(label);
  });

  it.each(['refseq_transcript_id', 'nb_exons', 'overlapping_gene_percent', 'overlapping_cnv_percent', 'overlap_type'])(
    'shows the empty-value marker in %s when the gene has no value',
    async id => {
      const screen = await renderRows();

      await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
    },
  );
});
