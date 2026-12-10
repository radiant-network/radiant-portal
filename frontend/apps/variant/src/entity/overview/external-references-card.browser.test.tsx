import { describe, expect, it } from 'vitest';

import type { VariantOverview } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import ExternalReferencesCard from './external-references-card';

const OVERVIEW = { clinvar_name: '906693', locus: '5-90855813-C-G', rsnumber: 'rs56382582' } as VariantOverview;

describe('External references card', () => {
  it.each([
    ['ClinVar', 'https://www.ncbi.nlm.nih.gov/clinvar/variation/906693'],
    ['gnomAD', 'https://gnomad.broadinstitute.org/variant/5-90855813-C-G?dataset=gnomad_r4'],
    ['dbSNP', 'https://www.ncbi.nlm.nih.gov/snp/rs56382582'],
  ])('links the variant to %s', async (name, href) => {
    const screen = await renderWithProviders(<ExternalReferencesCard data={OVERVIEW} />);

    await expect.element(screen.getByRole('link', { name })).toHaveAttribute('href', href);
  });

  it('says when the variant has no external reference', async () => {
    const screen = await renderWithProviders(<ExternalReferencesCard data={{} as VariantOverview} />);

    await expect.element(screen.getByText('No data for this variant.', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('link').elements()).toHaveLength(0);
  });
});
