import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { VariantInterpretedCase } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getInterpretedCasesColumns } from './interpreted-cases-table-settings';

const COLUMNS = [
  'case_id',
  'interpretation_updated_on',
  'condition_name',
  'classification',
  'zygosity',
  'inheritance',
  'diagnosis_lab_code',
  'analysis_catalog_code',
  'status_code',
];

const CASE = {
  case_id: 1225,
  patient_id: 1558,
  relationship_to_proband: 'proband',
  interpretation_updated_on: '2026-10-08T12:00:00Z',
  condition_id: 'MONDO:0000004',
  condition_name: 'adrenocortical insufficiency',
  classification: 'Likely_pathogenic',
  zygosity: 'HET',
  diagnosis_lab_code: 'LDM-CHUSJ',
  diagnosis_lab_name: 'Laboratoire de diagnostic moléculaire',
  analysis_catalog_code: 'WGA',
  analysis_catalog_name: 'Whole Genome Analysis',
  status_code: 'in_progress',
} as unknown as VariantInterpretedCase;

const EMPTY_CASE = { case_id: 1, patient_id: 1 } as unknown as VariantInterpretedCase;

function renderRows(language = 'en') {
  return renderTableRows(getInterpretedCasesColumns(i18n.getFixedT(language)), [CASE, EMPTY_CASE], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Interpreted cases table row', () => {
  it.each([
    ['en', 'Proband'],
    ['fr', 'Cas index'],
  ])('shows the case with the relationship to the proband in an outline badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const cell = cellOf(screen, 'case_id');

    await expect.element(cell.getByRole('button', { name: '1225' })).toBeInTheDocument();
    await expect.element(cell.getByText(label, { exact: true })).toHaveClass('border');
  });

  it('shows the interpretation date', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'interpretation_updated_on').getByText('2026-10-08', { exact: true }))
      .toBeInTheDocument();
  });

  it.each(['adrenocortical insufficiency', 'MONDO:0000004'])(
    'links the condition %s to the Monarch ontology',
    async name => {
      const screen = await renderRows();

      await expect
        .element(cellOf(screen, 'condition_name').getByRole('link', { name, exact: true }))
        .toHaveAttribute('href', 'http://purl.obolibrary.org/obo/MONDO_0000004');
    },
  );

  it('shows the classification abbreviated in an orange badge', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'classification').getByText('LP', { exact: true }))
      .toHaveClass('bg-badge-orange');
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
    ['en', 'In Progress'],
    ['fr', 'En cours'],
  ])('shows the status in a blue badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect.element(cellOf(screen, 'status_code').getByText(label, { exact: true })).toHaveClass('bg-badge-blue');
  });

  it('shows the empty-value marker in the inheritance, not yet provided', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'inheritance').getByText('-', { exact: true })).toBeInTheDocument();
  });

  it.each([
    'interpretation_updated_on',
    'condition_name',
    'classification',
    'zygosity',
    'diagnosis_lab_code',
    'analysis_catalog_code',
    'status_code',
  ])('shows the empty-value marker in %s when the case has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
