import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { type GermlineSNVOccurrence, VepImpact } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getGermlineSNVOccurrenceColumns } from './germline-snv-occurrence-table-settings';

const COLUMNS = [
  'hgvsg',
  'variant_class',
  'dbSNP',
  'symbol',
  'aa_change',
  'max_impact_score',
  'is_mane_select',
  'omim_inheritance_code',
  'cmc_tier',
  'cmc_sample_mutated',
  'clinvar',
  'exomiser_gene_combined_score',
  'exomiser_acmg_classification',
  'gnomad_v3_af',
  'germline_pf_wgs',
  'genotype_quality',
  'zygosity',
  'ad_ratio',
];

const OCCURRENCE = {
  locus_id: '-7757831234369093632',
  locus: '5-90855813-C-G',
  hgvsg: 'chr5:g.90855813C>G',
  variant_class: 'SNV',
  rsnumber: 'rs56382582',
  symbol: 'ADGRV1',
  aa_change: 'p.His5889Gln',
  vep_impact: VepImpact.MODERATE,
  picked_consequences: ['missense_variant'],
  is_canonical: true,
  is_mane_select: true,
  is_mane_plus: false,
  omim_inheritance_code: ['AD'],
  clinvar: ['Uncertain_significance'],
  exomiser_gene_combined_score: 0.9071,
  exomiser_acmg_classification: 'Uncertain_significance',
  gnomad_v3_af: 0.00002345,
  germline_pf_wgs: 0.66666,
  genotype_quality: 62,
  zygosity: 'HET',
  ad_ratio: 0.4123,
} as GermlineSNVOccurrence;

const EMPTY_OCCURRENCE = {
  locus_id: '1',
  locus: '1-1-A-T',
  hgvsg: 'chr1:g.1A>T',
  variant_class: 'SNV',
} as GermlineSNVOccurrence;

function renderRows(language = 'en') {
  return renderTableRows(
    getGermlineSNVOccurrenceColumns({ t: i18n.getFixedT(language) }),
    [OCCURRENCE, EMPTY_OCCURRENCE],
    COLUMNS,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Germline SNV occurrence table row', () => {
  it.each([
    ['hgvsg', 'chr5:g.90855813C>G'],
    ['aa_change', 'p.His5889Gln'],
    ['exomiser_gene_combined_score', '0.907'],
    ['gnomad_v3_af', '2.35e-5'],
    ['genotype_quality', '62.00'],
    ['zygosity', '0/1'],
    ['ad_ratio', '0.41'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('shows the variant type in an outline badge', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'variant_class').getByText('SNV', { exact: true })).toHaveClass('border');
  });

  it('links the rsID to dbSNP', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'dbSNP').getByRole('link', { name: 'rs56382582' }))
      .toHaveAttribute('href', 'https://www.ncbi.nlm.nih.gov/snp/rs56382582');
  });

  it('links the gene to OMIM and offers to add it to the query', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'symbol');

    await expect
      .element(cell.getByRole('link', { name: 'ADGRV1' }))
      .toHaveAttribute(
        'href',
        'https://www.omim.org/search?index=entry&start=1&limit=10&sort=score+desc%2C+prefix_sort+desc&search=ADGRV1',
      );
    await expect.element(cell.getByRole('button', { name: 'Add ADGRV1 to the query' })).toBeInTheDocument();
  });

  it('shows the most deleterious consequence with its impact indicator', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'max_impact_score');

    await expect.element(cell.getByText('Missense', { exact: true })).toBeInTheDocument();
    expect(cell.element().querySelector('.text-indicator-amber')).not.toBeNull();
  });

  it('shows the canonical and MANE Select badges only', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'is_mane_select').element();

    await expect.element(cellOf(screen, 'is_mane_select')).toBeInTheDocument();
    expect(cell.querySelector('[data-cy="mane-c"]')).not.toBeNull();
    expect(cell.querySelector('[data-cy="mane-m"]')).not.toBeNull();
    expect(cell.querySelector('[data-cy="mane-p"]')).toBeNull();
  });

  it.each([
    ['en', 'Autosomal Dominant'],
    ['fr', 'Dominant Autosomique'],
  ])('shows the OMIM inheritance in an outline badge with its label in a tooltip (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const badge = cellOf(screen, 'omim_inheritance_code').getByText('AD', { exact: true });

    await expect.element(badge).toHaveClass('border');
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(label);
  });

  it('shows the tier in a neutral badge', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'cmc_tier').getByText('ND', { exact: true }).element().parentElement!)
      .toHaveClass('bg-badge-neutral');
  });

  it.each(['clinvar', 'exomiser_acmg_classification'])('shows the classification of %s in a yellow badge', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText('VUS', { exact: true })).toHaveClass('bg-badge-yellow');
  });

  it('shows a red dot when the gnomAD frequency is under 1%', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'gnomad_v3_af')).toBeInTheDocument();
    expect(cellOf(screen, 'gnomad_v3_af').element().querySelector('.bg-red-500')).not.toBeNull();
  });

  it('links the germline frequency to the patients of the variant', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'germline_pf_wgs').getByRole('link', { name: '6.67e-1' }))
      .toHaveAttribute('href', '/radiant/variants/entity/-7757831234369093632?tab=patients');
  });

  it.each([
    'dbSNP',
    'symbol',
    'aa_change',
    'max_impact_score',
    'is_mane_select',
    'omim_inheritance_code',
    'cmc_sample_mutated',
    'clinvar',
    'exomiser_gene_combined_score',
    'gnomad_v3_af',
    'germline_pf_wgs',
    'genotype_quality',
    'zygosity',
    'ad_ratio',
  ])('shows the empty-value marker in %s when the variant has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
