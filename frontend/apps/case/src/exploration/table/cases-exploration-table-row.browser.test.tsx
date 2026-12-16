import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseResult } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getCaseExplorationColumns } from './cases-exploration-table-settings';

const COLUMNS = [
  'case_id',
  'proband_id',
  'submitter_proband_id',
  'priority_code',
  'status_code',
  'case_type',
  'analysis_catalog_code',
  'primary_condition_id',
  'ordering_organization_code',
  'proband_submitter_sample_ids',
  'run_names',
  'project_code',
  'created_on',
  'updated_on',
  'prescriber',
  'diagnosis_lab_code',
  'organization_code',
  'actions',
];

const CASE = {
  case_id: 1225,
  proband_id: 1558,
  submitter_proband_id: 'MRN-283773',
  priority_code: 'routine',
  status_code: 'in_progress',
  case_type: 'germline_family',
  analysis_catalog_code: 'WGA',
  analysis_catalog_name: 'Whole Genome Analysis',
  primary_condition_id: 'MONDO:0700092',
  primary_condition_name: 'neurodevelopmental disorder',
  ordering_organization_code: 'CHUSJ',
  ordering_organization_name: 'Centre hospitalier universitaire Sainte-Justine',
  proband_submitter_sample_ids: ['S13224', 'S13225'],
  run_names: ['1617'],
  project_code: 'N1',
  project_name: 'Project N1',
  created_on: '2026-09-21T12:00:00Z',
  updated_on: '2026-10-02T12:00:00Z',
  prescriber: 'Felix Laflamme',
  diagnosis_lab_code: 'LDM-CHUSJ',
  diagnosis_lab_name: 'Laboratoire de diagnostic moléculaire',
  organization_code: 'CHUSJ',
  organization_name: 'Centre hospitalier universitaire Sainte-Justine',
  assignees: [],
  has_variants: true,
} as unknown as CaseResult;

const CASE_PATH = '/radiant/case/entity/1225';

const EMPTY_CASE = {
  case_id: 1,
  diagnosis_lab_code: 'LDM-CHUSJ',
  assignees: [],
  has_variants: false,
} as unknown as CaseResult;

function renderRows(language = 'en') {
  return renderTableRows(getCaseExplorationColumns(i18n.getFixedT(language)), [CASE, EMPTY_CASE], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Cases table row', () => {
  it.each([
    ['proband_id', '1558'],
    ['submitter_proband_id', 'MRN-283773'],
    ['prescriber', 'Felix Laflamme'],
    ['created_on', '2026-09-21'],
    ['updated_on', '2026-10-02'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('links the case to its page', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'case_id').getByRole('link', { name: '1225' }))
      .toHaveAttribute('href', CASE_PATH);
  });

  it.each([
    ['en', 'Routine', 'Routine Service'],
    ['fr', 'Routine', 'Service de routine'],
  ])('shows the priority with its grey indicator and its name in a tooltip (%s)', async (language, label, tooltip) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const priority = cellOf(screen, 'priority_code').getByText(label, { exact: true });

    await expect.element(priority).toBeInTheDocument();
    expect(cellOf(screen, 'priority_code').element().querySelector('.text-indicator-grey')).not.toBeNull();
    await userEvent.hover(priority);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(tooltip);
  });

  it.each([
    ['en', 'In Progress'],
    ['fr', 'En cours'],
  ])('shows the status in a blue badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect.element(cellOf(screen, 'status_code').getByText(label, { exact: true })).toHaveClass('bg-badge-blue');
  });

  it.each([
    ['en', 'Germline family'],
    ['fr', 'Germinal familial'],
  ])('shows the case type with the family icon (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const cell = cellOf(screen, 'case_type');

    await expect.element(cell.getByText(label, { exact: true })).toBeInTheDocument();
    expect(cell.element().querySelector('.lucide-users')).not.toBeNull();
  });

  it.each([
    ['analysis_catalog_code', 'WGA', 'Whole Genome Analysis'],
    ['ordering_organization_code', 'CHUSJ', 'Centre hospitalier universitaire Sainte-Justine'],
    ['project_code', 'N1', 'Project N1'],
    ['diagnosis_lab_code', 'LDM-CHUSJ', 'Laboratoire de diagnostic moléculaire'],
    ['organization_code', 'CHUSJ', 'Centre hospitalier universitaire Sainte-Justine'],
  ])('shows the code of %s with its name in a tooltip', async (id, code, name) => {
    const screen = await renderRows();
    const value = cellOf(screen, id).getByText(code, { exact: true });

    await userEvent.hover(value);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(name);
  });

  it('links the primary condition to the Monarch ontology', async () => {
    const screen = await renderRows();

    await expect
      .element(
        cellOf(screen, 'primary_condition_id').getByRole('link', {
          name: 'neurodevelopmental disorder (MONDO:0700092)',
        }),
      )
      .toHaveAttribute('href', 'http://purl.obolibrary.org/obo/MONDO_0700092');
  });

  it.each([
    ['proband_submitter_sample_ids', ['S13224', 'S13225']],
    ['run_names', ['1617']],
  ])('lists each value of %s', async (id, values) => {
    const screen = await renderRows();

    for (const value of values) {
      await expect.element(cellOf(screen, id).getByText(value, { exact: true })).toBeInTheDocument();
    }
  });

  it.each([
    ['View Case', CASE_PATH, ''],
    ['View Variants', CASE_PATH, '?tab=variants'],
  ])('opens %s from the case actions', async (action, pathname, search) => {
    const screen = await renderRows();

    await userEvent.click(cellOf(screen, 'actions').getByRole('button', { name: 'Case actions' }));
    await userEvent.click(page.getByRole('menuitem', { name: action }));

    await expect.poll(() => screen.router.state.location).toMatchObject({ pathname, search });
  });

  it.each([
    'priority_code',
    'status_code',
    'case_type',
    'analysis_catalog_code',
    'primary_condition_id',
    'ordering_organization_code',
    'proband_submitter_sample_ids',
    'run_names',
    'project_code',
    'created_on',
    'updated_on',
    'organization_code',
  ])('shows the empty-value marker in %s when the case has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
