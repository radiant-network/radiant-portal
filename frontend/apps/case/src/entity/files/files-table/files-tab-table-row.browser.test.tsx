import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { DocumentResult } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getCaseEntityDocumentsColumns } from './files-tab-table-settings';

const COLUMNS = [
  'name',
  'format_code',
  'data_type_code',
  'size',
  'patient_id',
  'relationship_to_proband_code',
  'submitter_sample_id',
  'task_id',
  'created_on',
  'seq_id',
  'hash',
  'run_alias',
];

const FILE = {
  document_id: 1,
  name: 'variants.CA1225.snv.vep.slivar.vcf.gz',
  format_code: 'vcf',
  data_type_code: 'snv',
  size: 1535450808,
  patient_id: 1558,
  relationship_to_proband_code: 'proband',
  submitter_sample_id: 'S13224',
  task_id: 1000092,
  created_on: '2026-09-21T12:00:00Z',
  seq_id: 1044,
  hash: '5d41402abc4b2a76b9719d911017c592',
  run_alias: 'A00516_0169',
} as unknown as DocumentResult;

const EMPTY_FILE = { document_id: 2 } as unknown as DocumentResult;

function renderRows(language = 'en') {
  return renderTableRows(getCaseEntityDocumentsColumns(i18n.getFixedT(language)), [FILE, EMPTY_FILE], COLUMNS);
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Case files table row', () => {
  it.each([
    ['name', 'variants.CA1225.snv.vep.slivar.vcf.gz'],
    ['size', '1.43 GB'],
    ['patient_id', '1558'],
    ['submitter_sample_id', 'S13224'],
    ['task_id', '1000092'],
    ['created_on', '2026-09-21'],
    ['seq_id', '1044'],
    ['hash', '5d41402abc4b2a76b9719d911017c592'],
    ['run_alias', 'A00516_0169'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['en', 'format_code', 'vcf', 'VCF File'],
    ['fr', 'format_code', 'vcf', 'Fichier VCF'],
    ['en', 'data_type_code', 'snv', 'Germline SNV'],
    ['fr', 'data_type_code', 'snv', 'SNV constitutionnel'],
  ])('shows the code in an outline badge with its name in a tooltip (%s, %s)', async (language, id, code, name) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const badge = cellOf(screen, id).getByText(code, { exact: true });

    await expect.element(badge).toHaveClass('border');
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(name);
  });

  it.each([
    ['en', 'Proband'],
    ['fr', 'Cas index'],
  ])('shows the relationship in an outline badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect
      .element(cellOf(screen, 'relationship_to_proband_code').getByText(label, { exact: true }))
      .toHaveClass('border');
  });

  it.each(['name', 'format_code', 'data_type_code', 'size', 'patient_id', 'created_on', 'seq_id', 'hash', 'run_alias'])(
    'shows the empty-value marker in %s when the file has no value',
    async id => {
      const screen = await renderRows();

      await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
    },
  );
});
