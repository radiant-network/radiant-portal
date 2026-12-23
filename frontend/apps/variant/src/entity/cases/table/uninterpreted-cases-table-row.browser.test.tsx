import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { VariantUninterpretedCase } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getUninterpretedCasesColumns } from './uninterpreted-cases-table-settings';

const COLUMNS = [
  'case_id',
  'affected_status',
  'observed_phenotypes',
  'zygosity',
  'diagnosis_lab_code',
  'submitter_sample_id',
  'updated_on',
  'analysis_catalog_code',
  'patient_id',
  'actions',
];

const CASE = {
  case_id: 1225,
  patient_id: 1559,
  seq_id: 1045,
  affected_status: 'affected',
  observed_phenotypes: [{ id: 'HP:0001263', name: 'Global developmental delay' }],
  zygosity: 'HET',
  diagnosis_lab_code: 'LDM-CHUSJ',
  diagnosis_lab_name: 'Laboratoire de diagnostic moléculaire',
  submitter_sample_id: 'S13225',
  updated_on: '2026-10-02T12:00:00Z',
  analysis_catalog_code: 'WGA',
  analysis_catalog_name: 'Whole Genome Analysis',
} as unknown as VariantUninterpretedCase;

const CASE_PATH = '/radiant/case/entity/1225';

const EMPTY_CASE = {
  case_id: 1,
  seq_id: 1,
  observed_phenotypes: [],
} as unknown as VariantUninterpretedCase;

function renderRows(language = 'en') {
  return renderTableRows(getUninterpretedCasesColumns(i18n.getFixedT(language)), [CASE, EMPTY_CASE], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Uninterpreted cases table row', () => {
  it.each([
    ['en', 'Seq. 1045'],
    ['fr', 'Séq. 1045'],
  ])('shows the case with its sequencing id (%s)', async (language, sequencing) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const cell = cellOf(screen, 'case_id');

    await expect.element(cell.getByRole('button', { name: '1225' })).toBeInTheDocument();
    await expect.element(cell.getByText(sequencing, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['en', 'Affected'],
    ['fr', 'Atteint'],
  ])('shows the affected status in a red badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect
      .element(cellOf(screen, 'affected_status').getByText(label, { exact: true }))
      .toHaveClass('bg-badge-red');
  });

  it('links the observed phenotype to the HPO ontology', async () => {
    const screen = await renderRows();

    await expect
      .element(
        cellOf(screen, 'observed_phenotypes').getByRole('link', { name: 'Global developmental delay (HP:0001263)' }),
      )
      .toHaveAttribute('href', 'http://purl.obolibrary.org/obo/HP_0001263');
  });

  it('shows the zygosity in an outline badge', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'zygosity').getByText('HET', { exact: true })).toHaveClass('border');
  });

  it.each([
    ['diagnosis_lab_code', 'LDM-CHUSJ', 'Laboratoire de diagnostic moléculaire'],
    ['analysis_catalog_code', 'WGA', 'Whole Genome Analysis'],
  ])('shows the code of %s with its name in a tooltip', async (id, code, name) => {
    const screen = await renderRows();
    const value = cellOf(screen, id).getByText(code, { exact: true });

    await userEvent.hover(value);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(name);
  });

  it.each([
    ['submitter_sample_id', 'S13225'],
    ['updated_on', '2026-10-02'],
    ['patient_id', '1559'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['View Case', CASE_PATH, ''],
    ['View Variants', CASE_PATH, `?tab=variants&seq_id=${CASE.seq_id}`],
  ])('opens %s from the case actions', async (action, pathname, search) => {
    const screen = await renderRows();

    await userEvent.click(cellOf(screen, 'actions').getByRole('button', { name: 'Case actions' }));
    await userEvent.click(page.getByRole('menuitem', { name: action }));

    await expect.poll(() => screen.router.state.location).toMatchObject({ pathname, search });
  });

  it.each([
    'affected_status',
    'observed_phenotypes',
    'zygosity',
    'diagnosis_lab_code',
    'submitter_sample_id',
    'updated_on',
    'analysis_catalog_code',
    'patient_id',
  ])('shows the empty-value marker in %s when the case has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
