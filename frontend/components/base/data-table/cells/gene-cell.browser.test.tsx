import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import GeneCell from '@/components/base/data-table/cells/gene-cell';
import {
  getDefaultQBContext,
  QBProvider,
  useQBMultiselectValue,
} from '@/components/base/query-builder/hooks/use-query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';

const OMIM_SEARCH_URL =
  'https://www.omim.org/search?index=entry&start=1&limit=10&sort=score+desc%2C+prefix_sort+desc&search=BRCA1';

function SymbolPill() {
  const symbols = useQBMultiselectValue('symbol');
  return <output data-testid="symbol-pill">{JSON.stringify(symbols)}</output>;
}

function renderGene(symbol?: string, existingSymbols: string[] = []) {
  const context = getDefaultQBContext();
  const sqons = existingSymbols.length
    ? [{ ...context.sqons[0], content: [{ op: 'in', content: { field: 'symbol', value: existingSymbols } }] }]
    : context.sqons;

  return renderWithProviders(
    <QBProvider {...context} sqons={sqons as typeof context.sqons}>
      <>
        <GeneCell symbol={symbol} />
        <SymbolPill />
      </>
    </QBProvider>,
  );
}

describe('Gene cell', () => {
  it('links the symbol to its OMIM search', async () => {
    const screen = await renderGene('BRCA1');

    const link = screen.getByRole('link', { name: 'BRCA1' });
    await expect.element(link).toHaveAttribute('href', OMIM_SEARCH_URL);
    await expect.element(link).toHaveAttribute('target', '_blank');
  });

  it('adds the symbol to the symbol pill of the query', async () => {
    const screen = await renderGene('BRCA1');
    await expect.element(screen.getByTestId('symbol-pill')).toHaveTextContent('[]');

    await userEvent.click(screen.getByRole('button', { name: 'Add BRCA1 to the query' }));

    await expect.element(screen.getByTestId('symbol-pill')).toHaveTextContent('["BRCA1"]');
  });

  it('appends the symbol to the symbols already in the pill', async () => {
    const screen = await renderGene('BRCA1', ['TP53']);

    await userEvent.click(screen.getByRole('button', { name: 'Add BRCA1 to the query' }));

    await expect.element(screen.getByTestId('symbol-pill')).toHaveTextContent('["TP53","BRCA1"]');
  });

  it('leaves the pill unchanged when the symbol is already in it', async () => {
    const screen = await renderGene('TP53', ['TP53']);

    await userEvent.click(screen.getByRole('button', { name: 'Add TP53 to the query' }));

    await expect.element(screen.getByTestId('symbol-pill')).toHaveTextContent('["TP53"]');
  });

  it('shows the empty-value marker without a symbol', async () => {
    const screen = await renderGene();

    await expect.element(screen.getByText('-', { exact: true })).toBeInTheDocument();
    await expect.element(screen.getByRole('link')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
  });
});
