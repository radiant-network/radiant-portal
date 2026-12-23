import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import type { GeneCoverage } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import OpenInCell, { type OpenInSample } from './open-in-cell';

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
  ensembl_gene_id: 'ENSG00000169057',
  chromosome: 'X',
  start: 154021573,
  end: 154137103,
} as GeneCoverage;

const MT_CO1 = {
  symbol: 'MT-CO1',
  ensembl_gene_id: 'ENSG00000198804',
  chromosome: 'M',
  start: 5904,
  end: 7445,
} as GeneCoverage;

const NO_POSITION = { symbol: 'MECP2', chromosome: 'X' } as GeneCoverage;
const ENSEMBL_ID = 'ENSG00000999999';
const NO_SYMBOL = { symbol: ENSEMBL_ID, ensembl_gene_id: ENSEMBL_ID, chromosome: 'X' } as GeneCoverage;
const SUFFIXED_ID = `${ENSEMBL_ID}_chrX`;
const NO_SYMBOL_UNRECOGNISED = { symbol: SUFFIXED_ID, chromosome: 'X' } as GeneCoverage;
const NO_SYMBOL_REASON = 'This gene has no symbol to filter the variants on';

const SNV_NAME = 'Open the SNVs of MECP2 in a new tab';
const CNV_NAME = 'Open the CNVs of MECP2 in a new tab';
const IGV_NAME = 'Open MECP2 in IGV';
const NO_POSITION_REASON = 'The position of this gene is unknown';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

const mockIgvTracks = () =>
  worker.use(
    http.get('*/api/:tenant/igv/public_tracks', () => HttpResponse.json({})),
    http.get('*/api/:tenant/igv/:caseId', () => HttpResponse.json({ alignment: [] })),
  );

const renderCell = (gene: GeneCoverage, sample: Partial<OpenInSample> = {}) =>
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

  it('disables SNV and CNV for a gene whose symbol is its Ensembl ID, and IGV since such a gene has no position', async () => {
    await renderCell(NO_SYMBOL);

    await expectDisabledWithReason(`Open the SNVs of ${ENSEMBL_ID} in a new tab`, NO_SYMBOL_REASON);
    await expectDisabledWithReason(`Open the CNVs of ${ENSEMBL_ID} in a new tab`, NO_SYMBOL_REASON);
    await expectDisabledWithReason(`Open ${ENSEMBL_ID} in IGV`, NO_POSITION_REASON);
  });

  it('disables SNV and CNV for an Ensembl name the API could not read as an ID', async () => {
    await renderCell(NO_SYMBOL_UNRECOGNISED);

    await expectDisabledWithReason(`Open the SNVs of ${SUFFIXED_ID} in a new tab`, NO_SYMBOL_REASON);
    await expectDisabledWithReason(`Open the CNVs of ${SUFFIXED_ID} in a new tab`, NO_SYMBOL_REASON);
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
    { when: 'the gene has no position', gene: NO_POSITION, sample: {}, reason: NO_POSITION_REASON },
  ])('disables IGV when $when, and says why', async ({ gene, sample, reason }) => {
    await renderCell(gene, sample);

    await expectDisabledWithReason(IGV_NAME, reason);
    await expect.element(page.getByRole('link', { name: SNV_NAME })).toBeInTheDocument();
  });

  it('says in French why IGV is disabled for a gene with no position', async () => {
    await i18n.changeLanguage('fr');
    await renderCell(NO_POSITION);

    await expectDisabledWithReason('Ouvrir MECP2 dans IGV', 'La position de ce gène est inconnue');
  });

  it.each([
    { gene: MECP2, locus: 'chrX:154021473-154137203' },
    { gene: MT_CO1, locus: 'chrM:5804-7545' },
  ])('opens IGV on $gene.symbol, with a margin on each side', async ({ gene, locus }) => {
    mockIgvTracks();
    await renderCell(gene);

    await page.getByRole('button', { name: `Open ${gene.symbol} in IGV` }).click();

    await expect.element(page.getByRole('status', { name: 'igv' })).toHaveTextContent(locus);
  });
});
