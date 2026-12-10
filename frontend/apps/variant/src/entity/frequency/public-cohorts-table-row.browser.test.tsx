import { afterEach, describe, expect, it } from 'vitest';

import type { ExternalFrequencies } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getPublicCohortsColumns } from './table-settings';

const COLUMNS = ['cohort', 'ac', 'an', 'hom', 'af'];
const LOCUS = '1-1000-A-G';

const TOPMED: ExternalFrequencies = { cohort: 'topmed_bravo', ac: 3, an: 264690, hom: 0, af: 0.0000113342 };
const GNOMAD: ExternalFrequencies = { cohort: 'gnomad_genomes_v3', ac: 1, an: 152312, hom: 0, af: 0.0000065654 };
const THOUSAND_GENOMES: ExternalFrequencies = { cohort: '1000_genomes' };
const EMPTY = {} as ExternalFrequencies;

function renderRows(language = 'en') {
  return renderTableRows(
    getPublicCohortsColumns(i18n.getFixedT(language), LOCUS),
    [TOPMED, GNOMAD, THOUSAND_GENOMES, EMPTY],
    COLUMNS,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Public cohorts table row', () => {
  it.each([
    [0, 'TopMed', `https://bravo.sph.umich.edu/freeze8/hg38/variant/snv/${LOCUS}`],
    [1, 'gnomAD 4.1.0 Joint', `https://gnomad.broadinstitute.org/variant/${LOCUS}?dataset=gnomad_r4`],
  ])('links the cohort of row %i to its variant page', async (rowIndex, name, href) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'cohort', rowIndex).getByRole('link', { name })).toHaveAttribute('href', href);
  });

  it('shows a cohort without a variant page as text', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'cohort', 2);

    await expect.element(cell.getByText('1000 Genomes', { exact: true })).toBeInTheDocument();
    expect(cell.element().querySelector('a')).toBeNull();
  });

  it.each([
    ['en', 'ac', '3'],
    ['en', 'an', '264,690'],
    ['en', 'hom', '0'],
    ['fr', 'an', '264 690'],
  ])('(%s) shows the count of %s as %s', async (language, id, text) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('shows the frequency in exponential notation', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'af').getByText('1.13e-5', { exact: true })).toBeInTheDocument();
  });

  it.each(COLUMNS)('shows the empty-value marker in %s when the cohort has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 3).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
