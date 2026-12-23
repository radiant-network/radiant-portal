import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseEntity as CaseEntityType } from '@/api/api';
import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import CaseEntity from './case-entity';

const CASE_API = '*/api/:tenant/cases/:caseId';
const QC_ENABLED = { features: { caseVariantsReportTenants: [], caseQcTenants: [TEST_TENANT] } };
const QC_ENABLED_ELSEWHERE = { features: { caseVariantsReportTenants: [], caseQcTenants: ['other-tenant'] } };

const CASE = {
  case_id: 1225,
  case_type: 'germline',
  members: [],
  tasks: [],
  assignees: [],
  sequencing_experiments: [
    { seq_id: 1, relationship_to_proband: 'proband', sample_submitter_id: 'S1', has_variants: true },
    { seq_id: 2, relationship_to_proband: 'father', sample_submitter_id: 'S2', has_variants: true },
  ],
} as unknown as CaseEntityType;

function renderCase(initialEntry: string, loaderData: unknown = QC_ENABLED) {
  return renderWithProviders(<CaseEntity />, { path: '/case/entity/:caseId', initialEntry, loaderData });
}

function search(screen: Awaited<ReturnType<typeof renderCase>>) {
  return new URLSearchParams(screen.router.state.location.search);
}

describe('Case entity tabs', () => {
  it('opens the Details tab when the URL names no tab', async () => {
    worker.use(http.get(CASE_API, () => delay('infinite')));
    const screen = await renderCase('/case/entity/1225', null);

    await expect.element(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => screen.router.state.location.search).toBe('?tab=details');
  });

  it('hides the QC tab and opens Details when its feature flag is off for the tenant', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json(CASE)));
    const screen = await renderCase('/case/entity/1225?tab=qc', QC_ENABLED_ELSEWHERE);

    await expect.element(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    await expect.element(page.getByRole('tab', { name: 'QC' })).not.toBeInTheDocument();
    await expect.poll(() => search(screen).get('tab')).toBe('details');
  });

  it('disables the QC tab of a case with no sequenced sample, and says why', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json({ ...CASE, sequencing_experiments: [] })));
    await renderCase('/case/entity/1225');

    const qcTab = page.getByRole('tab', { name: 'QC', exact: true });
    await expect.element(qcTab).toBeDisabled();
    await expect.element(qcTab).toHaveAccessibleDescription('No sequenced sample for this case');
  });

  it('opens Details from a QC link of a case with no sequenced sample', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json({ ...CASE, sequencing_experiments: [] })));
    const screen = await renderCase('/case/entity/1225?tab=qc');

    await expect.element(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => search(screen).get('tab')).toBe('details');
  });
});

describe('QC tab', () => {
  // A sample with no gene coverage keeps the sample select as the view's only select
  beforeEach(() => {
    worker.use(
      http.post(`${CASE_API}/:seqId/gene_coverage/summary`, () => HttpResponse.json({ total: 0, count_by_status: {} })),
      http.post(`${CASE_API}/:seqId/gene_coverage/list`, () => HttpResponse.json({ count: 0, list: [] })),
    );
  });

  it('opens on Overview, with no sample select', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json(CASE)));
    const screen = await renderCase('/case/entity/1225');

    await userEvent.click(page.getByRole('tab', { name: 'QC' }));

    await expect.element(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => search(screen).get('qc_view')).toBe('overview');
    await expect.element(page.getByRole('combobox')).not.toBeInTheDocument();
  });

  it('selects the proband when the URL seq_id is not a QC sample', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json(CASE)));
    const screen = await renderCase('/case/entity/1225?tab=qc&qc_view=gene-coverage&seq_id=99');

    await expect.element(page.getByRole('combobox')).toHaveTextContent('Proband(S1)');
    await expect.poll(() => search(screen).get('seq_id')).toBe('1');
  });

  it('keeps the picked sample in the URL and across Gene Coverage and Metrics', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json(CASE)));
    const screen = await renderCase('/case/entity/1225?tab=qc&qc_view=gene-coverage');

    await userEvent.click(page.getByRole('combobox'));
    await userEvent.click(page.getByRole('option', { name: /Father/ }));
    await expect.poll(() => search(screen).get('seq_id')).toBe('2');

    await userEvent.click(page.getByRole('tab', { name: 'Metrics' }));

    await expect.poll(() => search(screen).get('qc_view')).toBe('metrics');
    await expect.element(page.getByRole('combobox')).toHaveTextContent('Father(S2)');
  });

  it('moves between the QC views with the arrow keys', async () => {
    worker.use(http.get(CASE_API, () => HttpResponse.json(CASE)));
    await renderCase('/case/entity/1225?tab=qc&qc_view=overview');

    page.getByRole('tab', { name: 'Overview' }).element().focus();
    await userEvent.keyboard('{ArrowRight}');

    await expect.element(page.getByRole('tab', { name: 'Gene Coverage' })).toHaveAttribute('aria-selected', 'true');
  });
});
