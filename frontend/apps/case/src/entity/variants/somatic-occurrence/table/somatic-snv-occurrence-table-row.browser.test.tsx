import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { type SomaticSNVOccurrence, VepImpact } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getSomaticSNVColumns } from './somatic-snv-table-settings';

const COLUMNS = [
  'hgvsg',
  'variant_class',
  'dbSNP',
  'symbol',
  'aa_change',
  'is_mane_select',
  'max_impact_score',
  'omim_inheritance_code',
  'hotspot',
  'cmc_tier',
  'cmc_sample_mutated',
  'clinvar',
  'gnomad_v3_af',
  'somatic_pf_to_wgs',
  'somatic_pf_tn_wgs',
  'germline_pf_wgs',
  'sq',
  'aq',
  'ad_ratio',
];

const OCCURRENCE = {
  locus_id: '-8929279848199749632',
  locus: '1-21836953-C-T',
  chromosome: '1',
  start: 21836953,
  reference: 'C',
  alternate: 'T',
  hgvsg: 'chr1:g.21836953C>T',
  variant_class: 'SNV',
  rsnumber: 'rs150666616',
  symbol: 'HSPG2',
  aa_change: 'p.Val3402Met',
  vep_impact: VepImpact.MODERATE,
  picked_consequences: ['missense_variant'],
  is_canonical: true,
  is_mane_select: true,
  is_mane_plus: false,
  omim_inheritance_code: ['AR'],
  hotspot: true,
  cmc_tier: 'Other',
  cmc_sample_mutated: 3,
  cmc_sample_ratio: 0.0000522,
  cmc_mutation_url: 'https://cancer.sanger.ac.uk/cosmic/mutation/overview?id=43568042',
  clinvar: ['Uncertain_significance'],
  gnomad_v3_af: 0.000234,
  somatic_pc_to_wgs: 1,
  somatic_pf_to_wgs: 1,
  somatic_pc_tn_wgs: 2,
  somatic_pf_tn_wgs: 0.5,
  germline_pc_wgs: 0,
  germline_pf_wgs: 0,
  sq: 45.5,
  aq: 12,
  ad_ratio: 0.2412,
} as SomaticSNVOccurrence;

const EMPTY_OCCURRENCE = {
  locus_id: '1',
  locus: '1-1-A-T',
  hgvsg: 'chr1:g.1A>T',
  variant_class: 'SNV',
} as SomaticSNVOccurrence;

function renderRows(language = 'en') {
  return renderTableRows(
    getSomaticSNVColumns({ t: i18n.getFixedT(language) }),
    [OCCURRENCE, EMPTY_OCCURRENCE],
    COLUMNS,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Somatic SNV occurrence table row', () => {
  it.each([
    ['hgvsg', 'chr1:g.21836953C>T'],
    ['aa_change', 'p.Val3402Met'],
    ['gnomad_v3_af', '2.34e-4'],
    ['sq', '45.50'],
    ['aq', '12.00'],
    ['ad_ratio', '0.24'],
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
      .element(cellOf(screen, 'dbSNP').getByRole('link', { name: 'rs150666616' }))
      .toHaveAttribute('href', 'https://www.ncbi.nlm.nih.gov/snp/rs150666616');
  });

  it('links the gene to OMIM and offers to add it to the query', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'symbol');

    await expect
      .element(cell.getByRole('link', { name: 'HSPG2' }))
      .toHaveAttribute(
        'href',
        'https://www.omim.org/search?index=entry&start=1&limit=10&sort=score+desc%2C+prefix_sort+desc&search=HSPG2',
      );
    await expect.element(cell.getByRole('button', { name: 'Add HSPG2 to the query' })).toBeInTheDocument();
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
    ['en', 'Autosomal Recessive'],
    ['fr', 'Récessif Autosomique'],
  ])('shows the OMIM inheritance in an outline badge with its label in a tooltip (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const badge = cellOf(screen, 'omim_inheritance_code').getByText('AR', { exact: true });

    await expect.element(badge).toHaveClass('border');
    await userEvent.hover(badge);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(label);
  });

  it('shows a red flame for a hotspot and a muted one otherwise', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'hotspot')).toBeInTheDocument();
    expect(cellOf(screen, 'hotspot').element().querySelector('svg')).toHaveClass('text-indicator-red');
    expect(cellOf(screen, 'hotspot', 1).element().querySelector('svg')).toHaveClass('text-muted-foreground/40');
  });

  it('links the tier to Franklin in a neutral badge', async () => {
    const screen = await renderRows();
    const link = cellOf(screen, 'cmc_tier').getByRole('link', { name: 'Other, open in Franklin (new tab)' });

    await expect.element(link).toHaveClass('bg-badge-neutral');
    await expect
      .element(link)
      .toHaveAttribute('href', 'https://franklin.genoox.com/clinical-db/variant/snpTumor/chr1-21836953-C-T-hg38');
  });

  it('shows ND in a neutral badge when the tier is missing', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'cmc_tier', 1).getByText('ND', { exact: true }).element().parentElement!)
      .toHaveClass('bg-badge-neutral');
  });

  it('links the CMC sample count to COSMIC with its ratio', async () => {
    const screen = await renderRows();
    const cell = cellOf(screen, 'cmc_sample_mutated');

    await expect
      .element(cell.getByRole('link', { name: '3 COSMIC samples, open in COSMIC (new tab)' }))
      .toHaveAttribute('href', 'https://cancer.sanger.ac.uk/cosmic/mutation/overview?id=43568042');
    await expect.element(cell.getByText('(5.22e-5)', { exact: true })).toBeInTheDocument();
  });

  it('shows the ClinVar classification in a yellow badge', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'clinvar').getByText('VUS', { exact: true })).toHaveClass('bg-badge-yellow');
  });

  it('shows a red dot when the gnomAD frequency is under 1%', async () => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, 'gnomad_v3_af')).toBeInTheDocument();
    expect(cellOf(screen, 'gnomad_v3_af').element().querySelector('.bg-red-500')).not.toBeNull();
  });

  it.each([
    ['somatic_pf_to_wgs', '1 (1.00e+0)', 'OtherCases'],
    ['somatic_pf_tn_wgs', '2 (5.00e-1)', 'OtherCases'],
    ['germline_pf_wgs', '0 (0)', 'InterpretedCases'],
  ])('links the frequency of %s to the cases of the variant', async (id, text, cases) => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, id).getByRole('link', { name: text }))
      .toHaveAttribute('href', `/radiant/variants/entity/-8929279848199749632?tab=patients&cases=${cases}`);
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
    'gnomad_v3_af',
    'somatic_pf_to_wgs',
    'somatic_pf_tn_wgs',
    'germline_pf_wgs',
    'sq',
    'aq',
    'ad_ratio',
  ])('shows the empty-value marker in %s when the variant has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
