import { afterEach, describe, expect, it } from 'vitest';

import type { GeneCoverage } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import type { OpenInSample } from './cells/open-in-cell';
import { coverageColumnId, getGeneCoverageColumns } from './gene-coverage-table-settings';

const DEPTHS = [5, 15, 30, 50, 100, 200, 300, 400, 500, 1000];
const CHOSEN_DEPTH = 30;
const SAMPLE: OpenInSample = { caseId: 1, seqId: 1, isSomatic: false, hasSnv: true, hasCnv: true, hasIgvFiles: true };
const BOLD = 'font-semibold';
const MONO = 'font-mono';
const EMPTY_VALUE = '-';

const BRCA2 = {
  symbol: 'BRCA2',
  size: 84193,
  average_coverage: 41.2,
  coverage: { '5': 99.9, '15': 99.1, '30': 90.4 },
  status: 'fail',
  status_by_depth: { '5': 'pass', '15': 'pass', '30': 'fail' },
} as unknown as GeneCoverage;
const TP53 = { ...BRCA2, symbol: 'TP53', status: 'warning' } as GeneCoverage;
const NO_SYMBOL = {
  ...BRCA2,
  symbol: 'ENSG00000280071',
  ensembl_gene_id: 'ENSG00000280071',
  status: 'pass',
} as GeneCoverage;
const SRY = { ...BRCA2, symbol: 'SRY', status: 'unmappable', status_by_depth: {} } as unknown as GeneCoverage;
const ROWS = [BRCA2, TP53, NO_SYMBOL, SRY];

const COLUMNS = ['gene', 'status', 'size', 'average_coverage', ...DEPTHS.map(coverageColumnId)];

function renderRows({ language = 'en', showAllDepths = false } = {}) {
  const columns = getGeneCoverageColumns(i18n.getFixedT(language), {
    depths: DEPTHS,
    depth: CHOSEN_DEPTH,
    showAllDepths,
    sample: SAMPLE,
  });
  return renderTableRows(columns, ROWS, COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Gene coverage table row', () => {
  it('shows a gene symbol in bold, and an Ensembl ID in mono font', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'gene', 0).getByText('BRCA2', { exact: true })).toHaveClass(BOLD);
    await expect.element(cellOf(screen, 'gene', 2).getByText('ENSG00000280071', { exact: true })).toHaveClass(MONO);
  });

  it.each([
    ['en', ['Fail', 'Warning', 'Pass', 'Unmappable']],
    ['fr', ['Échec', 'Attention', 'Conforme', 'Non mappable']],
  ])('shows each status in a badge of its tone (%s)', async (language, labels) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows({ language });

    const tones = ['bg-badge-red', 'bg-badge-amber', 'bg-badge-green', 'bg-badge-neutral'];
    for (const [row, label] of labels.entries()) {
      await expect.element(cellOf(screen, 'status', row).getByText(label, { exact: true })).toHaveClass(tones[row]);
    }
  });

  it('shows the size without decimals, and the mean coverage with one decimal and its unit', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'size').getByText('84,193', { exact: true })).toBeInTheDocument();
    await expect.element(cellOf(screen, 'average_coverage').getByText('41.2x', { exact: true })).toBeInTheDocument();
  });

  it('shows only the chosen depth, in bold, until all depths are shown', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, coverageColumnId(CHOSEN_DEPTH)).getByText('90.4', { exact: true }))
      .toHaveClass(BOLD);
    expect(screen.container.querySelector(`[data-testid="cell-${coverageColumnId(15)}-0"]`)).toBeNull();
  });

  it('shows the other depths in regular weight when all depths are shown', async () => {
    const screen = await renderRows({ showAllDepths: true });

    await expect.element(cellOf(screen, coverageColumnId(15)).getByText('99.1', { exact: true })).not.toHaveClass(BOLD);
    await expect
      .element(cellOf(screen, coverageColumnId(CHOSEN_DEPTH)).getByText('90.4', { exact: true }))
      .toHaveClass(BOLD);
  });

  it('shows the empty-value marker for a depth with no value', async () => {
    const screen = await renderRows({ showAllDepths: true });

    await expect
      .element(cellOf(screen, coverageColumnId(1000)).getByText(EMPTY_VALUE, { exact: true }))
      .toBeInTheDocument();
  });
});
