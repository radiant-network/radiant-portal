import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type {
  CreateGenePanelRequest,
  GenePanelDetail,
  GenePanelExportBody,
  GenePanelSummary,
  GenePanelVersionGene,
  PublishGenePanelVersionRequest,
} from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { AlertDialogProvider } from '@/components/base/dialog/alert-dialog-provider';
import { Toaster } from '@/components/base/shadcn/sonner';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { columnTexts, sortBy } from '@/components/tests/table-sort';

import GenePanelsSection from './gene-panels-section';

const PANELS_API = '*/api/:tenant/gene_panels';

const gene = (index: number, symbol: string, since_version = 1): GenePanelVersionGene => ({
  ensembl_id: `ENSG0000000000${index}`,
  symbol,
  since_version,
});

const ACTA1 = gene(1, 'ACTA1');
const DMD = gene(2, 'DMD');
const TTN = gene(3, 'TTN', 2);
const RYR1 = gene(4, 'RYR1');

const MMG: GenePanelSummary = {
  id: 1,
  code: 'MMG',
  name_en: 'Muscle diseases',
  name_fr: 'Maladies musculaires',
  description: 'Every muscle disease',
  created_on: '2026-01-10T12:00:00Z',
  version: 2,
  version_date: '2026-11-20T12:00:00Z',
  version_author: 'Data Manager',
  gene_count: 3,
};

const EPI: GenePanelSummary = {
  id: 2,
  code: 'EPI',
  name_en: 'Epilepsy',
  name_fr: '',
  description: '',
  created_on: '2026-03-05T12:00:00Z',
  version: 1,
  version_date: '2026-03-05T12:00:00Z',
  version_author: '',
  gene_count: 2,
};

const MMG_DETAIL: GenePanelDetail = {
  ...MMG,
  versions: [
    {
      version: 2,
      note: 'Annual review',
      created_on: '2026-11-20T12:00:00Z',
      author: 'Data Manager',
      gene_count: 3,
      added: [TTN],
      removed: [RYR1],
    },
    { version: 1, note: 'Initial version.', created_on: '2026-01-10T12:00:00Z', gene_count: 3, added: [], removed: [] },
  ],
};

const GENES: Record<string, GenePanelVersionGene[]> = {
  '1/1': [ACTA1, DMD, RYR1],
  '1/2': [ACTA1, DMD, TTN],
  '2/1': [DMD, RYR1],
};

beforeEach(() => {
  worker.use(
    http.get(`${PANELS_API}/list`, ({ request }) => {
      const searched = new URL(request.url).searchParams.get('gene');
      if (!searched) return HttpResponse.json([EPI, MMG]);
      return HttpResponse.json(searched.toUpperCase() === 'TTN' ? [{ ...MMG, matched_gene: 'TTN' }] : []);
    }),
    http.get(`${PANELS_API}/hgnc_changes`, () =>
      HttpResponse.json([
        { ensembl_id: ACTA1.ensembl_id, symbol: 'ACTA1', status: 'renamed', current_symbol: 'ACTA9', panel_ids: [1] },
        { ensembl_id: DMD.ensembl_id, symbol: 'DMD', status: 'withdrawn', panel_ids: [1] },
      ]),
    ),
    http.get(`${PANELS_API}/:id/versions/:version/genes`, ({ params }) =>
      HttpResponse.json(GENES[`${params.id}/${params.version}`]),
    ),
    http.get(`${PANELS_API}/:id`, ({ params }) =>
      HttpResponse.json(params.id === '1' ? MMG_DETAIL : { ...EPI, versions: [] }),
    ),
    http.post(`${PANELS_API}/match`, () =>
      HttpResponse.json({
        matched: [
          { entry: 'RYR1', genes: [RYR1] },
          { entry: RYR1.ensembl_id, genes: [RYR1] },
          { entry: 'DMD', genes: [DMD] },
        ],
        unmatched: ['FOO1'],
      }),
    ),
  );
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

async function renderSection({ canManage = true } = {}) {
  await renderWithProviders(
    <AlertDialogProvider>
      <GenePanelsSection canManage={canManage} />
      <Toaster />
    </AlertDialogProvider>,
  );
  await expect.element(page.getByRole('button', { name: 'MMG', exact: true })).toBeInTheDocument();
}

const recordExports = () =>
  recordRequests<GenePanelExportBody>('post', `${PANELS_API}/export`, () => new HttpResponse('xlsx'));

const row = (code: string) => page.getByRole('row').filter({ hasText: code });

async function openMenu(code: string, item: string) {
  await userEvent.click(page.getByRole('button', { name: `Actions of ${code}` }));
  await userEvent.click(page.getByRole('menuitem', { name: item, exact: true }));
}

async function uploadGenes() {
  await userEvent.click(page.getByRole('button', { name: 'Add genes' }));
  const dialog = page.getByRole('dialog', { name: 'Upload a gene list' });
  await userEvent.fill(dialog.getByRole('textbox'), 'RYR1 DMD FOO1');
  await expect.element(dialog.getByRole('tab', { name: 'Unmatched (1)' })).toBeVisible();
  await expect.element(dialog.getByRole('button', { name: 'Upload', exact: true })).toBeEnabled();
  await userEvent.click(dialog.getByRole('button', { name: 'Upload', exact: true }));
}

async function publishDraft(note: string) {
  await userEvent.click(page.getByRole('button', { name: 'Save…' }));
  await userEvent.fill(page.getByRole('textbox', { name: 'Version note (required)' }), note);
  await userEvent.click(page.getByRole('button', { name: 'Publish v3' }));
}

describe('List of the gene panels', () => {
  it('shows the current version of each panel', async () => {
    await renderSection();

    await expect.element(page.getByText('2 gene panels')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Muscle diseases')).toBeInTheDocument();
    await expect.element(row('MMG').getByRole('button', { name: '3 genes in MMG' })).toBeInTheDocument();
    await expect.element(row('MMG').getByRole('button', { name: 'v2, versions of MMG' })).toBeInTheDocument();
    await expect.element(row('MMG').getByText('2026-11-20')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Data Manager')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('2026-01-10')).toBeInTheDocument();
  });

  it('shows the French labels when the UI is in French', async () => {
    await i18n.changeLanguage('fr');
    await renderSection();

    await expect.element(page.getByText('2 panels de gènes')).toBeInTheDocument();
    await expect.element(row('MMG').getByText('Maladies musculaires')).toBeInTheDocument();
    await expect.element(row('EPI').getByText('Epilepsy')).toBeInTheDocument();
  });

  it('tells which searched gene a panel contains', async () => {
    await renderSection();

    await userEvent.fill(page.getByRole('textbox', { name: 'Search by code, label or gene' }), 'ttn');

    await expect.element(row('MMG').getByText('contains TTN')).toBeInTheDocument();
    await expect.element(page.getByText('1 shown of 2')).toBeInTheDocument();
    await expect.element(row('EPI')).not.toBeInTheDocument();
  });

  it('sorts by creation date, ascending then descending', async () => {
    await renderSection();

    await sortBy('table', 'Created On');
    await expect.poll(() => columnTexts('table', 5)).toEqual(['2026-01-10', '2026-03-05']);
    await sortBy('table', 'Created On');
    await expect.poll(() => columnTexts('table', 5)).toEqual(['2026-03-05', '2026-01-10']);
  });

  it('tells how many genes of a panel HGNC changed', async () => {
    await renderSection();

    await expect.element(row('MMG').getByText('2 HGNC changes')).toBeInTheDocument();
    await expect.element(row('EPI').getByText(/HGNC/)).not.toBeInTheDocument();
  });
});

describe('Creation of a gene panel', () => {
  it('creates v1 from the recognised genes, each added once', async () => {
    const create = recordRequests<CreateGenePanelRequest>('post', PANELS_API, () =>
      HttpResponse.json({ id: 3, version: 1, filters_refreshed: true }, { status: 201 }),
    );
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'Add panel' }));
    await userEvent.fill(page.getByRole('textbox', { name: /^Code/ }), 'new panel');
    await userEvent.fill(page.getByRole('textbox', { name: /^Label/ }), ' New panel ');
    await uploadGenes();
    await expect.element(page.getByRole('button', { name: 'Remove RYR1' })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Create panel' }));

    await expect.poll(create.lastBody).toEqual({
      code: 'NEW_PANEL',
      name_en: 'New panel',
      name_fr: '',
      description: '',
      gene_ids: [DMD.ensembl_id, RYR1.ensembl_id],
      note: 'Initial version.',
    });
    await expect.element(page.getByText('Panel NEW_PANEL created.')).toBeInTheDocument();
  });

  it('marks the code, the label and the genes as required, and not the description', async () => {
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'Add panel' }));

    await expect.element(page.getByRole('textbox', { name: /^Code\s*\*$/ })).toBeInTheDocument();
    await expect.element(page.getByRole('textbox', { name: 'Description', exact: true })).toBeInTheDocument();
  });

  it('refuses a code already used and an empty list without a request', async () => {
    const create = recordRequests('post', PANELS_API, {});
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'Add panel' }));
    await userEvent.fill(page.getByRole('textbox', { name: /^Code/ }), 'mmg');
    await userEvent.fill(page.getByRole('textbox', { name: /^Label/ }), 'Copy');

    await userEvent.click(page.getByRole('button', { name: 'Create panel' }));

    await expect
      .element(page.getByRole('textbox', { name: /^Code/ }))
      .toHaveAccessibleDescription(/A panel with this code already exists\./);
    await expect.element(page.getByText('Add at least one gene.')).toBeInTheDocument();
    expect(create.requests).toHaveLength(0);
  });

  it('shows on the code field a code that someone else took in the meantime', async () => {
    recordRequests('post', PANELS_API, () =>
      HttpResponse.json({ status: 409, message: 'exists', detail: { field: 'code' } }, { status: 409 }),
    );
    await renderSection();
    await openMenu('EPI', 'Duplicate');
    await expect.element(page.getByRole('button', { name: 'Remove DMD' })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Create panel' }));

    await expect
      .element(page.getByRole('textbox', { name: /^Code/ }))
      .toHaveAccessibleDescription(/A panel with this code already exists\./);
  });

  it('duplicates a panel with its labels and genes, and names the source in the note', async () => {
    const create = recordRequests<CreateGenePanelRequest>('post', PANELS_API, () =>
      HttpResponse.json({ id: 3, version: 1, filters_refreshed: true }, { status: 201 }),
    );
    await renderSection();
    await openMenu('MMG', 'Duplicate');
    await expect.element(page.getByRole('button', { name: 'Remove TTN' })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Create panel' }));

    await expect.poll(create.lastBody).toEqual({
      code: 'MMG_COPIE',
      name_en: 'Muscle diseases (copy)',
      name_fr: 'Maladies musculaires (copy)',
      description: 'Every muscle disease',
      gene_ids: [ACTA1.ensembl_id, DMD.ensembl_id, TTN.ensembl_id],
      note: 'Initial version (copy of MMG v2).',
      source_panel_id: 1,
    });
    await expect.element(page.getByText('Panel MMG_COPIE created.')).toBeInTheDocument();
  });

  it('warns that the panel is saved when the filters could not be refreshed', async () => {
    recordRequests('post', PANELS_API, () =>
      HttpResponse.json({ id: 3, version: 1, filters_refreshed: false }, { status: 201 }),
    );
    await renderSection();
    await openMenu('EPI', 'Duplicate');
    await expect.element(page.getByRole('button', { name: 'Remove DMD' })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Create panel' }));

    await expect.element(page.getByText(/The change is saved, but the variant filters/)).toBeInTheDocument();
  });

  it('tells that the genes of the duplicated panel could not be loaded', async () => {
    worker.use(http.get(`${PANELS_API}/:id/versions/:version/genes`, () => new HttpResponse(null, { status: 500 })));
    await renderSection();

    await openMenu('MMG', 'Duplicate');

    await expect.element(page.getByText('Unable to load the genes.')).toBeVisible();
  });
});

describe('Information of a gene panel', () => {
  function recordUpdates() {
    const bodies: unknown[] = [];
    worker.use(
      http.put(`${PANELS_API}/:id`, async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 200 });
      }),
    );
    return bodies;
  }

  it('updates both labels of a panel that has a French one, and never the code', async () => {
    const bodies = recordUpdates();
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'MMG', exact: true }));
    await expect.element(page.getByRole('textbox', { name: 'Code' })).toBeDisabled();

    await userEvent.fill(page.getByRole('textbox', { name: /^Label \(French\)/ }), 'Muscles');
    await userEvent.click(page.getByRole('button', { name: 'Save', exact: true }));

    await expect
      .poll(() => bodies)
      .toEqual([{ name_en: 'Muscle diseases', name_fr: 'Muscles', description: 'Every muscle disease' }]);
    await expect.element(page.getByText('Panel MMG updated.')).toBeInTheDocument();
  });

  it('sends no request when nothing changed', async () => {
    const bodies = recordUpdates();
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'EPI', exact: true }));
    await expect.element(page.getByRole('textbox', { name: /^Label/ })).toHaveValue('Epilepsy');

    await userEvent.click(page.getByRole('button', { name: 'Save', exact: true }));

    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });
});

describe('Genes of a gene panel', () => {
  it('marks the genes that HGNC renamed or withdrew, and keeps them', async () => {
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: '3 genes in MMG' }));
    const sheet = page.getByRole('dialog');

    await expect
      .element(sheet.getByRole('row').filter({ hasText: 'ACTA1' }).getByText('Renamed ACTA9 by HGNC'))
      .toBeInTheDocument();
    await expect
      .element(sheet.getByRole('row').filter({ hasText: 'DMD' }).getByText('Withdrawn by HGNC'))
      .toBeInTheDocument();
  });

  it('shows since which version each gene is present', async () => {
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: '3 genes in MMG' }));
    const sheet = page.getByRole('dialog');

    await expect.element(sheet.getByRole('row').filter({ hasText: 'TTN' }).getByText('v2')).toBeInTheDocument();
    await expect.element(sheet.getByRole('row').filter({ hasText: 'DMD' }).getByText('v1')).toBeInTheDocument();
  });

  it('exports the whole current version when the genes are filtered', async () => {
    const exported = recordExports();
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: '3 genes in MMG' }));
    const sheet = page.getByRole('dialog');
    await userEvent.fill(sheet.getByRole('textbox', { name: 'Filter genes' }), 'dm');
    await expect.element(sheet.getByText('1 shown of 3')).toBeVisible();
    await expect.element(sheet.getByText('TTN')).not.toBeInTheDocument();

    await userEvent.click(sheet.getByRole('button', { name: 'Export (Excel)' }));

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1 }] });
  });

  it('exports nothing for a panel without version', async () => {
    const empty = { ...EPI, version: 0, version_date: undefined, gene_count: 0 };
    worker.use(
      http.get(`${PANELS_API}/list`, () => HttpResponse.json([empty, MMG])),
      http.get(`${PANELS_API}/2`, () => HttpResponse.json({ ...empty, versions: [] })),
    );
    await renderSection();

    await userEvent.click(page.getByRole('button', { name: 'Actions of EPI' }));
    await expect.element(page.getByRole('menuitem', { name: 'Version history' })).toBeVisible();
    await expect.element(page.getByRole('menuitem', { name: 'Export (Excel)' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(page.getByRole('button', { name: '0 genes in EPI' }));

    await expect
      .element(page.getByRole('dialog').getByRole('button', { name: 'Export (Excel)' }))
      .toHaveAttribute('aria-disabled', 'true');
  });

  it('publishes the added and removed genes together, with a note', async () => {
    const publish = recordRequests<PublishGenePanelVersionRequest>('post', `${PANELS_API}/:id/versions`, () =>
      HttpResponse.json({ id: 1, version: 3, filters_refreshed: true }, { status: 201 }),
    );
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await expect.element(page.getByRole('button', { name: 'Save…' })).toBeDisabled();
    await userEvent.click(page.getByRole('button', { name: 'Remove TTN' }));
    await uploadGenes();
    await expect.element(page.getByText('1 gene added', { exact: true })).toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'Save…' }));

    await userEvent.click(page.getByRole('button', { name: 'Publish v3' }));
    await expect.element(page.getByText('Describe the reason for the change.')).toBeInTheDocument();
    expect(publish.requests).toHaveLength(0);

    await userEvent.fill(page.getByRole('textbox', { name: 'Version note (required)' }), 'Review');
    await userEvent.click(page.getByRole('button', { name: 'Publish v3' }));

    await expect.poll(publish.lastBody).toEqual({
      base_version: 2,
      gene_ids: [ACTA1.ensembl_id, DMD.ensembl_id, RYR1.ensembl_id],
      note: 'Review',
    });
    await expect.element(page.getByText('MMG: version v3 published.')).toBeInTheDocument();
    await expect.element(page.getByRole('tab', { name: /^Versions/ })).toHaveAttribute('data-state', 'active');
  });

  it('keeps the changes when someone else published a version, and applies them to it', async () => {
    recordRequests('post', `${PANELS_API}/:id/versions`, () => {
      GENES['1/3'] = [ACTA1, DMD, TTN, RYR1];
      worker.use(
        http.get(`${PANELS_API}/1`, () =>
          HttpResponse.json({ ...MMG_DETAIL, version: 3, version_author: 'Colleague', gene_count: 4 }),
        ),
      );
      return HttpResponse.json({ status: 409, message: 'outdated' }, { status: 409 });
    });
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await userEvent.click(page.getByRole('button', { name: 'Remove TTN' }));

    await publishDraft('Review');

    await expect.element(page.getByText(/Version v3 was published in the meantime \(Colleague\)/)).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Remove RYR1' })).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Remove TTN' })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Save…' }));

    await expect.element(page.getByRole('textbox', { name: 'Version note (required)' })).toHaveValue('Review');
    await expect.element(page.getByRole('button', { name: 'Publish v4' })).toBeEnabled();
  });

  it('warns when 10 genes or more are removed', async () => {
    GENES['1/2'] = Array.from({ length: 11 }, (_, index) => gene(index + 10, `GENE${index}`));
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await userEvent.click(page.getByRole('checkbox', { name: 'Select the filtered genes' }));
    await userEvent.click(page.getByRole('checkbox', { name: 'Select GENE0' }));
    await userEvent.click(page.getByRole('button', { name: 'Remove selection' }));

    await userEvent.click(page.getByRole('button', { name: 'Save…' }));

    await expect.element(page.getByText(/^10 genes will be removed from the panel\./)).toBeInTheDocument();
    GENES['1/2'] = [ACTA1, DMD, TTN];
  });

  it('does not publish an empty list', async () => {
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await userEvent.click(page.getByRole('checkbox', { name: 'Select the filtered genes' }));
    await expect.element(page.getByText(/3 genes selected/)).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Remove selection' }));

    await expect.element(page.getByRole('dialog').getByText('3 genes removed')).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Save…' })).toBeDisabled();
    await userEvent.hover(page.getByRole('button', { name: 'Save…' }));
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('The panel must contain at least one gene');
  });

  it('asks once when the tab is changed with the keyboard', async () => {
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await userEvent.click(page.getByRole('button', { name: 'Remove TTN' }));
    const confirmation = page.getByRole('alertdialog', { name: 'Discard your changes?' });

    await userEvent.click(page.getByRole('tab', { name: /^Genes/ }));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(confirmation).toBeVisible();
    await userEvent.keyboard('{Escape}');

    await expect.element(confirmation).not.toBeInTheDocument();
    await new Promise(resolve => setTimeout(resolve, 500));
    await expect.element(confirmation).not.toBeInTheDocument();
    await expect.element(page.getByText('1 gene removed', { exact: true })).toBeVisible();
  });

  it('asks before the changes are lost, by a change of tab or by closing', async () => {
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await userEvent.click(page.getByRole('button', { name: 'Remove TTN' }));
    const confirmation = page.getByRole('alertdialog', { name: 'Discard your changes?' });

    await userEvent.click(page.getByRole('tab', { name: /^Versions/ }));
    await userEvent.click(confirmation.getByRole('button', { name: 'Cancel' }));
    await expect.element(confirmation).not.toBeInTheDocument();
    await expect.element(page.getByText('1 gene removed', { exact: true })).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await userEvent.click(confirmation.getByRole('button', { name: 'Discard changes' }));
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('leaves without a question when nothing changed', async () => {
    await renderSection();
    await openMenu('MMG', 'Edit gene list');
    await expect.element(page.getByRole('button', { name: 'Remove TTN' })).toBeVisible();

    await userEvent.click(page.getByRole('tab', { name: /^Versions/ }));

    await expect.element(page.getByRole('tab', { name: /^Versions/ })).toHaveAttribute('data-state', 'active');
    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('Versions of a gene panel', () => {
  it('lists the versions newest first, and their genes on demand', async () => {
    await renderSection();
    await openMenu('MMG', 'Version history');
    const versions = page.getByRole('dialog').getByRole('listitem');

    await expect.element(versions.nth(0)).toMatchTextContent(/v2Current3 genes2026-11-20 · Data ManagerAnnual review/);
    await expect.element(versions.nth(1)).toMatchTextContent(/v13 genes2026-01-10Initial version\./);
    await expect.element(page.getByText('Added genes (1)')).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Details' }));

    await expect.element(page.getByText('Added genes (1)')).toBeInTheDocument();
    await expect.element(page.getByText('RYR1', { exact: true })).toBeInTheDocument();
  });
});

describe('Export of the gene panels', () => {
  it('exports the current version of the selected panels', async () => {
    const exported = recordExports();
    await renderSection();
    const exportButton = page.getByRole('button', { name: 'Export (Excel)' });
    await expect.element(exportButton).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(row('MMG').getByRole('checkbox', { name: 'Select row', exact: true }));
    await expect.element(page.getByText(/1 panel selected/)).toBeInTheDocument();

    await userEvent.click(exportButton);

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1 }] });
  });

  it('exports the selected versions of a panel', async () => {
    const exported = recordExports();
    await renderSection();
    await openMenu('MMG', 'Version history');
    await userEvent.click(page.getByRole('checkbox', { name: 'Select all the versions' }));

    await userEvent.click(page.getByRole('dialog').getByRole('button', { name: 'Export (Excel)' }));

    await expect.poll(exported.lastBody).toEqual({ panels: [{ panel_id: 1, versions: [1, 2] }] });
  });
});

describe('Deletion of a gene panel', () => {
  it('deletes the panel once confirmed', async () => {
    const deleted: unknown[] = [];
    worker.use(
      http.delete(`${PANELS_API}/:id`, ({ params }) => {
        deleted.push(params.id);
        return HttpResponse.json({ id: 1, version: 2, filters_refreshed: true });
      }),
    );
    await renderSection();
    await openMenu('MMG', 'Delete');
    await expect.element(page.getByRole('alertdialog')).toMatchTextContent(/with its version history/);
    expect(deleted).toHaveLength(0);

    await userEvent.click(page.getByRole('button', { name: 'Delete panel' }));

    await expect.element(page.getByText('Panel MMG deleted.')).toBeInTheDocument();
    expect(deleted).toEqual(['1']);
  });

  it('keeps the panel open when the deletion is cancelled', async () => {
    await renderSection();
    await userEvent.click(page.getByRole('button', { name: 'MMG', exact: true }));
    await userEvent.click(page.getByRole('dialog').getByRole('button', { name: 'Delete' }));

    await userEvent.click(page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }));

    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });

  it('names the analyses that prevent the deletion', async () => {
    worker.use(
      http.delete(`${PANELS_API}/:id`, () =>
        HttpResponse.json({ status: 409, message: 'in use', detail: { analyses: ['WGA', 'RGDI'] } }, { status: 409 }),
      ),
    );
    await renderSection();
    await openMenu('MMG', 'Delete');

    await userEvent.click(page.getByRole('button', { name: 'Delete panel' }));

    await expect.element(page.getByText(/the analysis catalog uses it \(WGA, RGDI\)/)).toBeInTheDocument();
  });
});

describe('Comparison of gene panels', () => {
  const selectPanel = (code: string) =>
    userEvent.click(row(code).getByRole('checkbox', { name: 'Select row', exact: true }));

  it('compares the current versions of the selected panels', async () => {
    await renderSection();
    await expect.element(page.getByRole('button', { name: 'Compare' })).toHaveAttribute('aria-disabled', 'true');
    await selectPanel('MMG');
    await selectPanel('EPI');
    await expect.element(page.getByText(/2 panels selected/)).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Compare' }));

    await expect.element(page.getByRole('tab', { name: 'All (4)' })).toBeInTheDocument();
    await expect.element(row('DMD')).toMatchTextContent(/2\/2$/);

    await userEvent.click(page.getByRole('tab', { name: 'Common to All (1)' }));

    await expect.poll(() => columnTexts('table')).toEqual(['DMD']);

    await userEvent.click(page.getByRole('tab', { name: 'Differences (3)' }));

    await expect.poll(() => columnTexts('table')).toEqual(['ACTA1', 'RYR1', 'TTN']);
  });

  it('adds a version of a compared panel and removes another panel without leaving the page', async () => {
    await renderSection();
    await selectPanel('MMG');
    await selectPanel('EPI');
    await userEvent.click(page.getByRole('button', { name: 'Compare' }));

    await userEvent.click(page.getByRole('button', { name: 'Choose the versions of MMG' }));
    await userEvent.click(page.getByRole('menuitemcheckbox', { name: /^v1/ }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(page.getByRole('button', { name: 'Remove EPI' }));

    await expect.element(page.getByRole('cell', { name: /^MMG v1/ })).toBeInTheDocument();
    await expect.element(page.getByRole('cell', { name: /^MMG v2/ })).toBeInTheDocument();
    await expect.element(page.getByRole('cell', { name: /^EPI/ })).not.toBeInTheDocument();
    await expect.element(page.getByRole('tab', { name: 'Common to All (2)' })).toBeInTheDocument();
  });

  it('adds a panel to the comparison, and exports the compared versions', async () => {
    const exported = recordExports();
    await renderSection();
    await openMenu('MMG', 'Version history');
    const compareButton = page.getByRole('dialog').getByRole('button', { name: 'Compare' });
    await expect.element(compareButton).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(page.getByRole('checkbox', { name: 'Select all the versions' }));
    await userEvent.click(compareButton);
    await expect.element(page.getByRole('cell', { name: /^MMG v1/ })).toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: /^Panels/ }));
    await userEvent.click(page.getByRole('checkbox', { name: /EPI/ }));
    await userEvent.keyboard('{Escape}');

    await expect.element(page.getByRole('cell', { name: /^EPI v1/ })).toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'Export (Excel)' }));
    await expect.poll(exported.lastBody).toEqual({
      panels: [
        { panel_id: 1, versions: [1, 2] },
        { panel_id: 2, versions: [1] },
      ],
    });
  });

  it('tells that the genes or the versions could not be loaded', async () => {
    worker.use(
      http.get(`${PANELS_API}/:id/versions/:version/genes`, () => new HttpResponse(null, { status: 500 })),
      http.get(`${PANELS_API}/1`, () => new HttpResponse(null, { status: 500 })),
    );
    await renderSection();
    await selectPanel('MMG');
    await selectPanel('EPI');
    await userEvent.click(page.getByRole('button', { name: 'Compare' }));

    await expect.element(page.getByText('Unable to load the genes.')).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Choose the versions of MMG' }));
    await expect.element(page.getByText('Unable to load the versions.')).toBeVisible();
  });
});

describe('Read-only access', () => {
  it('offers no action that changes a panel', async () => {
    await renderSection({ canManage: false });
    await expect.element(page.getByRole('button', { name: 'Add panel' })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole('button', { name: 'Actions of MMG' }));
    await expect.element(page.getByRole('menuitem', { name: 'View genes' })).toBeInTheDocument();
    const items = page.getByRole('menuitem').elements();
    expect(items.map(item => item.textContent)).toEqual(['View genes', 'Version history', 'Export (Excel)']);

    await userEvent.click(page.getByRole('menuitem', { name: 'View genes' }));
    await expect.element(page.getByRole('dialog').getByText('TTN')).toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Edit gene list' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows the code, the label and the description', async () => {
    await renderSection({ canManage: false });
    await openMenu('MMG', 'View genes');

    await userEvent.click(page.getByRole('tab', { name: 'Information' }));

    const information = page.getByRole('tabpanel', { name: 'Information' });
    await expect.element(information.getByText('MMG', { exact: true })).toBeVisible();
    await expect.element(information.getByText('Muscle diseases')).toBeVisible();
    await expect.element(information.getByText('Every muscle disease')).toBeVisible();
  });
});
