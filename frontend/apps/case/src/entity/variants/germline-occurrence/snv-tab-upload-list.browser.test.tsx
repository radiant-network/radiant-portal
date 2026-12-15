import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { ListBodyWithSqon } from '@/api/api';
import { BooleanOperators, TermOperators } from '@/components/base/query-builder/type';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { openSidebarGroup } from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';

import SNVTab from './snv-tab';

const OCCURRENCES_API = '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId';
const BRAF = { symbol: 'BRAF', ensembl_gene_id: 'ENSG00000157764' };

const CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_snv_occurrence,
    aggregations: {
      gene: {
        items: [{ key: 'upload_list_symbol', translation_key: 'upload_list_symbol', type: FilterTypes.UPLOAD_LIST }],
      },
    },
  },
};

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
let geneSearch: ReturnType<typeof recordRequests<{ inputs: string[] }>>;

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, [{ locus_id: '1', hgvsg: 'chr1:g.1A>G' }]);
  geneSearch = recordRequests<{ inputs: string[] }>('post', '*/api/:tenant/genes/search', ({ body }) =>
    body.inputs.some(input => input.toLowerCase() === 'braf') ? [BRAF] : [],
  );
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 1 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function openUploadDialog() {
  await renderWithProviders(<SNVTab seqId={1} />, {
    config: CONFIG,
    path: '/case/entity/:caseId',
    initialEntry: '/case/entity/1225?seq_id=1044&task_id=10',
  });
  await expect.element(page.getByRole('table')).toBeInTheDocument();
  await openSidebarGroup('Gene');
  await clickDataCy('upload-list-button-symbol');
}

async function openUploadList(identifiers: string) {
  await openUploadDialog();
  await userEvent.fill(page.getByRole('dialog').getByRole('textbox'), identifiers);
  await expect.poll(geneSearch.lastBody).toEqual({ inputs: identifiers.split('\n') });
}

const summary = () => page.getByText('Summary table (1 mapped, 1 unmapped)');
const summaryTable = () => page.getByRole('dialog').getByRole('table');

describe('Upload list', () => {
  it('describes the identifiers, separators and file formats it takes', async () => {
    await openUploadDialog();

    await userEvent.hover(document.querySelector<HTMLElement>('[data-cy="upload-list-info"]')!);

    const popover = page.getByText('Identifiers and File Formats');
    await expect.element(popover).toBeVisible();
    for (const value of ['Gene Symbol, Ensembl ID', 'comma, space, new line', '.txt, .csv, .tsv']) {
      await expect.element(page.getByText(value)).toBeVisible();
    }
  });

  it('lists the identifiers matched to a gene and the unmatched ones in a summary that collapses', async () => {
    await openUploadList('braf\nunknownGene');

    await userEvent.click(summary());
    await expect.element(page.getByText('2 submitted identifiers mapped to 1 unique system identifier')).toBeVisible();
    await expect.element(summaryTable().getByRole('row').nth(2)).toHaveTextContent('brafENSG00000157764BRAF');

    await userEvent.click(page.getByRole('tab', { name: 'Unmatched (1)' }));

    await expect.element(summaryTable().getByRole('row').nth(1)).toHaveTextContent('unknownGene');

    await userEvent.click(summary());

    await expect.element(summaryTable()).not.toBeInTheDocument();
  });

  it('closes without filtering the variants on Cancel', async () => {
    await openUploadList('braf\nunknownGene');
    await expect.element(summary()).toBeVisible();

    await clickDataCy('upload-list-cancel');

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-cy="query-pill"]')).toHaveLength(0);
  });

  it('empties the identifiers and the summary on Clear', async () => {
    await openUploadList('braf\nunknownGene');
    await expect.element(summary()).toBeVisible();

    await clickDataCy('upload-list-clear');

    await expect.element(page.getByRole('dialog').getByRole('textbox')).toHaveValue('');
    await expect.element(summary()).not.toBeInTheDocument();
    expect(document.querySelector('[data-cy="upload-list-clear"]')).toBeNull();
  });

  it('filters the variants on the matched genes on Upload', async () => {
    await openUploadList('braf\nunknownGene');
    await expect.element(summary()).toBeVisible();

    await clickDataCy('upload-list-submit');

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: BooleanOperators.And,
        content: [{ content: { field: 'symbol', value: ['BRAF'] }, op: TermOperators.In }],
      });
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    await expect.element(page.getByText('Gene Symbol', { exact: true })).toBeInTheDocument();
  });
});
