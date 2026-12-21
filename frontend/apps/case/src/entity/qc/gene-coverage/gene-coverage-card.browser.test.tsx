import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type {
  GeneCoverage,
  GeneCoverageListBody,
  GeneCoverageSearchResponse,
  GeneCoverageSummary,
  GeneCoverageSummaryBody,
} from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';

import GeneCoverageCard from './gene-coverage-card';

const API = '*/api/:tenant/cases/:caseId/:seqId/gene_coverage';
const SAMPLE = { caseId: 1225, seqId: 1, isSomatic: false, hasSnv: true, hasCnv: true, hasIgvFiles: true };
const DEFAULT_SORT = [{ field: 'status', order: 'desc' }];
const FAIL_TONE = 'text-badge-red-foreground';
const WARNING_TONE = 'text-badge-amber-foreground';
const GREYED = 'text-muted-foreground';
const FAIL_FRAME = 'border-x-badge-red-foreground/30';
const WARNING_FRAME = 'border-x-badge-amber-foreground/30';
const NEUTRAL_FRAME = 'border-x-neutral-foreground/30';
const DEPTH_SELECT = /^Depth/;
const COMPLETENESS_SELECT = /^Bases ≥/;

const RULE = {
  depths: [5, 15, 30, 50, 100, 200, 300, 400, 500, 1000],
  completeness_options: [100, 98, 95, 90],
  default: { depth: 30, completeness: 98 },
  applied: { depth: 30, completeness: 98 },
  warning_floor: 95,
  unmappable: { average_coverage_below: 5, coverage_5x_below: 10 },
  status_order: ['fail', 'warning', 'unmappable', 'pass'],
} as GeneCoverageSummary['rule'];

const SUMMARY: GeneCoverageSummary = {
  total: 120,
  count_by_status: { pass: 100, warning: 12, fail: 6, unmappable: 2 },
  rule: RULE,
};

const BRCA2 = {
  symbol: 'BRCA2',
  size: 84193,
  average_coverage: 41.2,
  coverage: { '5': 99.9, '15': 99.1, '30': 90.4, '50': 60.2 },
  status: 'fail',
  status_by_depth: { '5': 'pass', '15': 'pass', '30': 'fail' },
} as unknown as GeneCoverage;

const TP53 = {
  symbol: 'TP53',
  size: 19149,
  average_coverage: 35.6,
  coverage: { '5': 99.9, '15': 99.5, '30': 96.1 },
  status: 'warning',
  status_by_depth: { '5': 'pass', '15': 'pass', '30': 'warning' },
} as unknown as GeneCoverage;

const SRY = {
  symbol: 'SRY',
  size: 897,
  average_coverage: 0.4,
  coverage: { '5': 2.1, '15': 0, '30': 0 },
  status: 'unmappable',
  status_by_depth: {},
} as unknown as GeneCoverage;

const LIST: GeneCoverageSearchResponse = { count: 120, list: [BRCA2, TP53, SRY] };

function mockApi(summary: GeneCoverageSummary = SUMMARY) {
  return {
    summary: recordRequests<GeneCoverageSummaryBody>('post', `${API}/summary`, summary),
    list: recordRequests<GeneCoverageListBody>('post', `${API}/list`, LIST),
  };
}

function renderCard() {
  return renderWithProviders(<GeneCoverageCard sample={SAMPLE} sampleSelect={<span>Proband (S1)</span>} />);
}

describe('Gene coverage card', () => {
  it('shows the gene count with its thousands separator, the summary line and one pill per status', async () => {
    mockApi({ ...SUMMARY, total: 19234 });
    await renderCard();

    await expect.element(page.getByText('19,234 genes')).toBeInTheDocument();
    await expect.element(page.getByText('All genes of the analysis · 30x on 98% of bases')).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: '12 Warning' })).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: / All$/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks for the worst genes first, 50 at a time, at the default criteria', async () => {
    const { list } = mockApi();
    await renderCard();

    await expect
      .poll(() => list.lastBody())
      .toMatchObject({ criteria: {}, sort: DEFAULT_SORT, limit: 50, page_index: 0 });
  });

  it('filters the table, not the summary, by the statuses whose pills are on', async () => {
    const { summary, list } = mockApi();
    await renderCard();

    await userEvent.click(page.getByRole('button', { name: '12 Warning' }));
    await userEvent.click(page.getByRole('button', { name: '6 Fail' }));

    await expect
      .poll(() => list.lastBody()?.search_criteria)
      .toEqual([{ field: 'status', operator: 'in', value: ['warning', 'fail'] }]);
    expect(summary.lastBody()).not.toHaveProperty('search_criteria');
  });

  it('names each criteria select with its chosen value', async () => {
    mockApi();
    await renderCard();

    await expect.element(page.getByRole('combobox', { name: DEPTH_SELECT })).toHaveAccessibleName('Depth 30x');
    await expect.element(page.getByRole('combobox', { name: COMPLETENESS_SELECT })).toHaveAccessibleName('Bases ≥ 98%');
  });

  it('sends a chosen depth, shows its column and a Reset link that goes back to the unsent defaults', async () => {
    const { summary, list } = mockApi();
    await renderCard();

    await userEvent.click(page.getByRole('combobox', { name: DEPTH_SELECT }));
    await userEvent.click(page.getByRole('option', { name: '50x' }));

    await expect.poll(() => list.lastBody()?.criteria).toEqual({ depth: 50, completeness: 98 });
    await expect.poll(() => summary.lastBody()?.criteria).toEqual({ depth: 50, completeness: 98 });
    await expect.element(page.getByRole('cell', { name: /^% ≥ 50x/ })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Reset' }));

    await expect.element(page.getByRole('cell', { name: /^% ≥ 30x/ })).toBeInTheDocument();
    await expect.element(page.getByRole('combobox', { name: DEPTH_SELECT })).toHaveAccessibleName('Depth 30x');
    await expect.element(page.getByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
    const sentCriteria = [...list.requests, ...summary.requests].map(request => request.body.criteria);
    expect(sentCriteria).not.toContainEqual({ depth: 30, completeness: 98 });
  });

  it('returns to the default sort when the sorted depth column is no longer shown', async () => {
    const { list } = mockApi();
    await renderCard();

    // userEvent finds a th as a columnheader, the locators as a cell, so the sort button is clicked in the DOM
    await expect.element(page.getByRole('cell', { name: /^% ≥ 30x/ })).toBeInTheDocument();
    page
      .getByRole('cell', { name: /^% ≥ 30x/ })
      .getByRole('button', { name: 'Sort' })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.poll(() => list.lastBody()?.sort?.[0]?.field).toBe('coverage_30x');

    await userEvent.click(page.getByRole('combobox', { name: DEPTH_SELECT }));
    await userEvent.click(page.getByRole('option', { name: '50x' }));

    await expect.poll(() => list.lastBody()?.sort).toEqual(DEFAULT_SORT);
  });

  it('goes back to the first page when a status pill changes', async () => {
    const { list } = mockApi();
    await renderCard();

    await userEvent.click(page.getByRole('button', { name: 'Go to next page' }));
    await expect.poll(() => list.lastBody()?.page_index).toBe(1);

    await userEvent.click(page.getByRole('button', { name: '6 Fail' }));

    await expect.poll(() => list.lastBody()?.page_index).toBe(0);
  });

  it('tints a value by its status at the chosen depth, and greys an unmappable gene', async () => {
    mockApi();
    await renderCard();

    await expect.element(page.getByRole('cell', { name: '90.4' })).toHaveClass(FAIL_TONE);
    await expect.element(page.getByRole('cell', { name: '96.1' })).toHaveClass(WARNING_TONE);
    await expect.element(page.getByRole('cell', { name: '84,193' })).not.toHaveClass(FAIL_TONE);
    await expect.element(page.getByRole('cell', { name: '897' })).toHaveClass(GREYED);
  });

  it('shows a column per depth when Show all depths is on, with the chosen one framed in its tones', async () => {
    mockApi();
    await renderCard();

    await userEvent.click(page.getByRole('switch', { name: 'Show all depths' }));

    await expect.element(page.getByRole('cell', { name: /^% ≥ 5x/ })).toBeInTheDocument();
    await expect.element(page.getByRole('cell', { name: /^% ≥ 1000x/ })).toBeInTheDocument();
    await expect.element(page.getByRole('cell', { name: '90.4' })).toHaveClass(FAIL_FRAME);
    await expect.element(page.getByRole('cell', { name: '96.1' })).toHaveClass(WARNING_FRAME);
    await expect.element(page.getByRole('cell', { name: /^% ≥ 30x/ })).toHaveClass(NEUTRAL_FRAME);
    await expect.element(page.getByRole('cell', { name: '60.2' })).not.toHaveClass(FAIL_TONE);
    await expect.element(page.getByRole('cell', { name: '60.2' })).not.toHaveClass(NEUTRAL_FRAME);
  });

  it('disables Export, and says why', async () => {
    mockApi();
    await renderCard();

    const exportButton = page.getByRole('button', { name: 'Export (CSV)' });
    await expect.element(exportButton).toBeDisabled();
    await expect.element(exportButton).toHaveAccessibleDescription('Export is coming soon');
  });

  it('says the coverage could not be loaded when the summary fails', async () => {
    mockApi();
    worker.use(http.post(`${API}/summary`, () => new HttpResponse(null, { status: 500 })));
    await renderCard();

    await expect.element(page.getByText('Error loading this content')).toBeInTheDocument();
    await expect.element(page.getByRole('table')).not.toBeInTheDocument();
  });

  it('replaces the previous counts with the error when the summary of new criteria fails, and keeps the criteria', async () => {
    mockApi();
    worker.use(
      http.post(`${API}/summary`, async ({ request }) => {
        const body = (await request.json()) as GeneCoverageSummaryBody;
        return body.criteria?.depth === 50 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(SUMMARY);
      }),
    );
    await renderCard();
    await expect.element(page.getByRole('button', { name: '12 Warning' })).toBeInTheDocument();

    await userEvent.click(page.getByRole('combobox', { name: DEPTH_SELECT }));
    await userEvent.click(page.getByRole('option', { name: '50x' }));

    await expect.element(page.getByText('Error loading this content')).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: '12 Warning' })).not.toBeInTheDocument();
    await expect.element(page.getByText('120 genes')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
  });

  it('shows one empty state, with no filters and no table, for a sample with no gene coverage', async () => {
    mockApi({ ...SUMMARY, total: 0, count_by_status: {} });
    await renderCard();

    await expect.element(page.getByText('No gene coverage for this sample')).toBeInTheDocument();
    await expect.element(page.getByRole('table')).not.toBeInTheDocument();
    await expect.element(page.getByRole('combobox', { name: DEPTH_SELECT })).not.toBeInTheDocument();
  });
});
