import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import OpenInCell, { type OpenInSample, type PositionedGeneCoverage } from './open-in-cell';

vi.mock('@/components/base/igv/igv', () => ({
  default: ({ locus }: { locus: string }) => <output aria-label="igv">{locus}</output>,
}));

const SAMPLE: OpenInSample = {
  caseId: 12,
  seqId: 34,
  isSomatic: false,
  hasSnv: true,
  hasCnv: true,
  hasIgvFiles: true,
};

const MECP2 = {
  symbol: 'MECP2',
  chromosome: 'X',
  start: 154021573,
  end: 154137103,
} as PositionedGeneCoverage;

const NO_SYMBOL = { ...MECP2, symbol: 'ENSG00000999999' } as PositionedGeneCoverage;
const NO_POSITION = { ...MECP2, start: undefined, end: undefined } as PositionedGeneCoverage;

const SNV_NAME = 'Open the SNVs of MECP2 in a new tab';
const CNV_NAME = 'Open the CNVs of MECP2 in a new tab';
const IGV_NAME = 'Open MECP2 in IGV';

const renderCell = (gene: PositionedGeneCoverage, sample: Partial<OpenInSample> = {}) =>
  renderWithProviders(<OpenInCell gene={gene} sample={{ ...SAMPLE, ...sample }} />);

const hrefOf = (name: string) => {
  const link = page.getByRole('link', { name }).element() as HTMLAnchorElement;
  return new URL(link.href);
};

const expectDisabledWithReason = async (name: string, reason: string) => {
  const button = page.getByRole('button', { name });
  await expect.element(button).toBeDisabled();
  await expect.element(button).toHaveAccessibleDescription(reason);
};

describe('OpenInCell', () => {
  it.each([
    { name: SNV_NAME, section: 'snv' },
    { name: CNV_NAME, section: 'cnv' },
  ])('links to the $section tab of the sample filtered on the gene, in a new tab', async ({ name, section }) => {
    await renderCell(MECP2);

    const url = hrefOf(name);
    expect(url.pathname).toBe(`/${TEST_TENANT}/case/entity/12`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      tab: 'variants',
      seq_id: '34',
      variant_section: section,
      gene: 'MECP2',
    });
    await expect.element(page.getByRole('link', { name })).toHaveAttribute('target', '_blank');
  });

  it('disables SNV when the sample has no SNV, and says why', async () => {
    await renderCell(MECP2, { hasSnv: false });

    await expectDisabledWithReason(SNV_NAME, 'No SNVs for this sample');
    await expect.element(page.getByRole('link', { name: CNV_NAME })).toBeInTheDocument();
  });

  it('disables CNV when the sample has no CNV, and says why', async () => {
    await renderCell(MECP2, { hasCnv: false });

    await expectDisabledWithReason(CNV_NAME, 'No CNVs for this sample');
    await expect.element(page.getByRole('link', { name: SNV_NAME })).toBeInTheDocument();
  });

  it('disables SNV and CNV for a gene with no symbol, but keeps IGV', async () => {
    await renderCell(NO_SYMBOL);

    const reason = 'This gene has no symbol to filter the variants on';
    await expectDisabledWithReason('Open the SNVs of ENSG00000999999 in a new tab', reason);
    await expectDisabledWithReason('Open the CNVs of ENSG00000999999 in a new tab', reason);
    await expect.element(page.getByRole('button', { name: 'Open ENSG00000999999 in IGV' })).toBeEnabled();
  });

  it('disables SNV and CNV for a somatic case, but keeps IGV', async () => {
    await renderCell(MECP2, { isSomatic: true });

    await expectDisabledWithReason(SNV_NAME, 'Not available for a somatic case');
    await expectDisabledWithReason(CNV_NAME, 'Not available for a somatic case');
    await expect.element(page.getByRole('button', { name: IGV_NAME })).toBeEnabled();
  });

  it.each([
    {
      when: 'the case has no alignment file',
      gene: MECP2,
      sample: { hasIgvFiles: false },
      reason: 'No alignment file available for this case',
    },
    { when: 'the gene has no position', gene: NO_POSITION, sample: {}, reason: 'The position of this gene is unknown' },
  ])('disables IGV when $when, and says why', async ({ gene, sample, reason }) => {
    await renderCell(gene, sample);

    await expectDisabledWithReason(IGV_NAME, reason);
  });

  it('opens IGV on the gene, with a margin on each side', async () => {
    worker.use(
      http.get('*/api/:tenant/igv/public_tracks', () => HttpResponse.json({})),
      http.get('*/api/:tenant/igv/:caseId', () => HttpResponse.json({ alignment: [] })),
    );
    await renderCell(MECP2);

    await page.getByRole('button', { name: IGV_NAME }).click();

    await expect.element(page.getByRole('status', { name: 'igv' })).toHaveTextContent('chrX:154021473-154137203');
  });
});
