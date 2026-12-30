import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';

import { Button } from '@/components/base/shadcn/button';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import UploadIdDialog, { type UploadIdEntry, type UploadIdMatches } from './upload-id-dialog';

const TP53: UploadIdEntry = { entry: 'TP53', symbol: 'TP53', ensembl_gene_id: 'ENSG00000141510' };

async function openDialog(matchIdentifiers: (identifiers: string[]) => Promise<UploadIdMatches>) {
  const onSubmit = vi.fn();
  const screen = await renderWithProviders(
    <UploadIdDialog
      variant="symbol"
      trigger={<Button>Open</Button>}
      matchIdentifiers={matchIdentifiers}
      onSubmit={onSubmit}
      submitLabel="Add genes"
      defaultSummaryOpen
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
  return { screen, onSubmit, submit: screen.getByRole('button', { name: 'Add genes' }) };
}

describe('UploadIdDialog', () => {
  it('splits the identifiers and submits the matched ones', async () => {
    const matchIdentifiers = vi.fn(async () => ({ matched: [TP53], unmatched: ['NOTAGENE'] }));
    const { screen, onSubmit, submit } = await openDialog(matchIdentifiers);
    await expect.element(submit).toBeDisabled();

    await userEvent.fill(screen.getByRole('textbox'), 'TP53,\tNOTAGENE\n');

    await expect.element(screen.getByText(TP53.ensembl_gene_id)).toBeVisible();
    expect(matchIdentifiers).toHaveBeenCalledExactlyOnceWith(['TP53', 'NOTAGENE']);
    await userEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith([TP53]);
  });

  it('reads the identifiers of a file', async () => {
    const matchIdentifiers = vi.fn(async () => ({ matched: [TP53], unmatched: [] }));
    const { screen } = await openDialog(matchIdentifiers);

    await userEvent.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(['"TP53"\tBRCA1\n'], 'genes.tsv', { type: 'text/tab-separated-values' }),
    );

    await expect.element(screen.getByText('genes.tsv')).toBeVisible();
    await vi.waitFor(() => expect(matchIdentifiers).toHaveBeenCalledExactlyOnceWith(['TP53', 'BRCA1']));
  });

  it('shows an error and submits nothing when the matching fails', async () => {
    const { screen, submit } = await openDialog(async () => {
      throw new Error('unavailable');
    });

    await userEvent.fill(screen.getByRole('textbox'), 'TP53');

    await expect.element(screen.getByRole('alert')).toBeVisible();
    await expect.element(submit).toBeDisabled();
  });

  it('keeps the matches of the last list when an earlier one answers later', async () => {
    const answers: Record<string, (matches: UploadIdMatches) => void> = {};
    const { screen } = await openDialog(
      ([identifier]) =>
        new Promise(resolve => {
          answers[identifier] = resolve;
        }),
    );

    await userEvent.fill(screen.getByRole('textbox'), 'OLD');
    await vi.waitFor(() => expect(answers.OLD).toBeDefined());
    await userEvent.fill(screen.getByRole('textbox'), 'TP53');
    await vi.waitFor(() => expect(answers.TP53).toBeDefined());
    answers.TP53({ matched: [TP53], unmatched: [] });
    await expect.element(screen.getByText(TP53.ensembl_gene_id)).toBeVisible();

    answers.OLD({ matched: [{ entry: 'OLD', symbol: 'OLD', ensembl_gene_id: 'ENSG00000000001' }], unmatched: [] });

    await expect.element(screen.getByText('ENSG00000000001')).not.toBeInTheDocument();
    await expect.element(screen.getByText(TP53.ensembl_gene_id)).toBeVisible();
  });
});
