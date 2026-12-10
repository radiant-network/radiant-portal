import { afterEach, describe, expect, it } from 'vitest';

import { type VariantOverview, VepImpact } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import MostDeleteriousConsequenceCard from './most-deleterious-consequence-card';

const LOCUS_ID = '-7757831234369093632';

const OVERVIEW = {
  locus: '5-90855813-C-G',
  symbol: 'ADGRV1',
  aa_change: 'p.His5889Gln',
  picked_consequences: ['missense_variant'],
  vep_impact: VepImpact.MODERATE,
  clinvar: ['Uncertain_significance', 'Likely_pathogenic'],
  germline_pc_wgs: 2,
  germline_pf_wgs: 0.6667,
  gnomad_v3_af: 0.0000234,
  transcript_id: 'ENST00000405460',
  is_canonical: true,
  is_mane_select: true,
  is_mane_plus: false,
  exon_rank: 82,
  exon_total: 90,
  dna_change: 'c.17667C>G',
  rsnumber: 'rs56382582',
} as VariantOverview;

const EMPTY_OVERVIEW = {
  locus: '5-90855813-C-G',
  picked_consequences: [],
  germline_pf_wgs: 0,
  gnomad_v3_af: 0,
  is_canonical: false,
  is_mane_select: false,
  is_mane_plus: false,
} as unknown as VariantOverview;

function renderCard(data = OVERVIEW) {
  return renderWithProviders(<MostDeleteriousConsequenceCard data={data} />, {
    path: '/variants/entity/:locusId',
    initialEntry: `/variants/entity/${LOCUS_ID}`,
  });
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Most deleterious consequence card', () => {
  it('links the gene to OMIM', async () => {
    const screen = await renderCard();

    await expect
      .element(screen.getByRole('link', { name: 'ADGRV1' }))
      .toHaveAttribute(
        'href',
        'https://www.omim.org/search?index=entry&start=1&limit=10&sort=score+desc%2C+prefix_sort+desc&search=ADGRV1',
      );
  });

  it.each([
    ['aa change', 'p.His5889Gln'],
    ['exon', 'Exon: 82/90'],
    ['DNA change', 'c.17667C>G'],
  ])('shows the %s', async (_, text) => {
    const screen = await renderCard();

    await expect.element(screen.getByText(text, { exact: true })).toBeInTheDocument();
  });

  it('shows the consequence with its moderate impact indicator', async () => {
    const screen = await renderCard();
    const consequence = screen.getByText('Missense', { exact: true });

    await expect.element(consequence).toBeInTheDocument();
    expect(consequence.element().parentElement!.querySelector('.text-indicator-amber')).not.toBeNull();
  });

  it.each([
    ['en', ['VUS', 'Likely Patho.']],
    ['fr', ['VUS', 'Probablement pathogénique']],
  ])(
    'shows each ClinVar classification in its colored badge, linked to the evidence tab (%s)',
    async (language, labels) => {
      await i18n.changeLanguage(language);
      const screen = await renderCard();
      const [vus, likelyPathogenic] = labels;

      await expect.element(screen.getByText(vus, { exact: true })).toHaveClass('bg-badge-yellow');
      await expect.element(screen.getByText(likelyPathogenic, { exact: true })).toHaveClass('bg-badge-orange');
      await expect
        .element(screen.getByRole('link', { name: vus }))
        .toHaveAttribute('href', `/radiant/variants/entity/${LOCUS_ID}?tab=evidenceAndConditions`);
    },
  );

  it('links the patient count and frequency to the cases tab', async () => {
    const screen = await renderCard();

    await expect
      .element(screen.getByRole('link', { name: '2 (6.67e-1)' }))
      .toHaveAttribute('href', `/radiant/variants/entity/${LOCUS_ID}?tab=patients`);
  });

  it.each([
    ['2.34e-5', 'https://gnomad.broadinstitute.org/variant/5-90855813-C-G?dataset=gnomad_r4'],
    ['ENST00000405460', 'https://www.ensembl.org/id/ENST00000405460'],
    ['rs56382582', 'https://www.ncbi.nlm.nih.gov/snp/rs56382582'],
  ])('links %s to its external page', async (name, href) => {
    const screen = await renderCard();

    await expect.element(screen.getByRole('link', { name })).toHaveAttribute('href', href);
  });

  it('shows the empty-value marker for every missing field', async () => {
    const screen = await renderCard(EMPTY_OVERVIEW);

    await expect.element(screen.getByText('No gene', { exact: true })).toBeInTheDocument();
    expect(screen.getByText('-', { exact: true }).elements()).toHaveLength(5);
    expect(screen.getByRole('link').elements()).toHaveLength(0);
  });
});
