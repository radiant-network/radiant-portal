import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseEntity, ListBodyWithSqon } from '@/api/api';
import { RangeOperators, TermOperators } from '@/components/base/query-builder/type';
import { FilterTypes, type PortalConfig } from '@/components/cores/applications-config';
import { httpCaseGermlineEntityApi } from '@/components/stories/api/api-case';
import { httpGermlineOccurrenceExpandResponse } from '@/components/stories/api/api-occurrence';
import { TEST_PORTAL_CONFIG } from '@/components/tests/portal-config';
import { checkFirstFacetValue, mockFacets, openFacet } from '@/components/tests/query-builder';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { recordRequests } from '@/components/tests/request-recorder';
import { worker } from '@/components/tests/setup-browser';
import { clickDataCy } from '@/components/tests/table-filters';
import { sortBy } from '@/components/tests/table-sort';

import SNVTab from './snv-tab';

const OCCURRENCES = [{ locus_id: '1', seq_id: 1, task_id: 10, hgvsg: 'chr1:g.1000A>G', variant_class: 'SNV' }];
const OCCURRENCES_API = '*/api/:tenant/occurrences/germline/snv/:caseId/:seqId/:taskId';

let list: ReturnType<typeof recordRequests<ListBodyWithSqon>>;
const pageRequest = () => ({ limit: list.lastBody()?.limit, page_index: list.lastBody()?.page_index });

beforeEach(() => {
  list = recordRequests<ListBodyWithSqon>('post', `${OCCURRENCES_API}/list`, OCCURRENCES);
  worker.use(
    http.post(`${OCCURRENCES_API}/count`, () => HttpResponse.json({ count: 100 })),
    http.get('*/api/users/saved_filters', () => HttpResponse.json([])),
  );
});

async function renderTab(config?: PortalConfig) {
  const screen = await renderWithProviders(
    <SWRConfig value={{ dedupingInterval: 0 }}>
      <SNVTab seqId={1} />
    </SWRConfig>,
    { config, path: '/case/entity/:caseId', initialEntry: '/case/entity/1225?seq_id=1044&task_id=10' },
  );
  await expect.element(page.getByText('chr1:g.1000A>G')).toBeInTheDocument();
  return screen;
}

describe('Germline SNV table request', () => {
  it('requests the variants of the case, sequencing and task', async () => {
    await renderTab();

    expect(list.lastUrl()?.pathname).toMatch(/\/1225\/1\/10\/list$/);
  });

  it('requests the variants sorted by Variant, ascending first', async () => {
    await renderTab();

    await sortBy('#germline_snv_occurrence', 'Variant');

    await expect.poll(() => list.lastBody()?.sort).toEqual([{ field: 'hgvsg', order: 'asc' }]);
  });

  it('requests the page shown by the pagination buttons, 30 variants at a time', async () => {
    await renderTab();
    await expect.poll(pageRequest).toEqual({ limit: 30, page_index: 0 });

    for (const [button, pageIndex] of [
      ['Go to next page', 1],
      ['Go to next page', 2],
      ['Go to previous page', 1],
      ['Go to first page', 0],
    ] as const) {
      await userEvent.click(page.getByRole('button', { name: button }));
      await expect.poll(pageRequest).toEqual({ limit: 30, page_index: pageIndex });
    }
  });
});

const FACETS_CONFIG: PortalConfig = {
  ...TEST_PORTAL_CONFIG,
  germline_snv_occurrence: {
    ...TEST_PORTAL_CONFIG.germline_snv_occurrence,
    aggregations: {
      variant: {
        items: [
          { key: 'variant_class', translation_key: 'variant_class', type: FilterTypes.MULTIPLE },
          {
            key: 'start',
            translation_key: 'start',
            type: FilterTypes.NUMERICAL,
            defaults: { min: 0, max: 100, defaultOperator: RangeOperators.Between },
          },
        ],
      },
    },
  },
};

async function applyNumericalFacet(field: string, inputs: Record<string, string>) {
  await openFacet('Variant', field);
  // The facet clears its inputs once the statistics are loaded, which shows the interval.
  await expect.poll(() => document.querySelector(`#${field}_interval`)).not.toBeNull();
  for (const [suffix, value] of Object.entries(inputs)) {
    const input = () => document.querySelector<HTMLInputElement>(`#${field}_${suffix}`);
    await userEvent.type(input()!, value);
    await expect.poll(() => input()?.value).toBe(value);
  }
  await clickDataCy(`facet-apply-button-${field}`);
}

describe('Germline SNV facets request', () => {
  beforeEach(() => mockFacets(OCCURRENCES_API, { variant_class: [{ key: 'SNV', count: 10 }] }));

  it('requests the germline SNV variants of the multiselect facet value', async () => {
    await renderTab(FACETS_CONFIG);

    await openFacet('Variant', 'variant_class');
    await checkFirstFacetValue('variant_class');
    await clickDataCy('facet-apply-button-variant_class');

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field: 'variant_class', value: ['SNV'] }, op: TermOperators.In }],
      });
    expect(list.lastUrl()?.pathname).toMatch(/\/occurrences\/germline\/snv\/1225\/1\/10\/list$/);
  });

  it('requests the germline SNV variants of the numerical facet range', async () => {
    await renderTab(FACETS_CONFIG);

    await applyNumericalFacet('start', { min: '1', max: '1' });

    await expect
      .poll(() => list.lastBody()?.sqon)
      .toEqual({
        op: 'and',
        content: [{ content: { field: 'start', value: [1, 1] }, op: RangeOperators.Between }],
      });
  });
});

describe('Germline SNV variant drawer', () => {
  it('opens the drawer of the variant clicked', async () => {
    const expanded = recordRequests(
      'get',
      `${OCCURRENCES_API}/:locusId/expanded`,
      () => new Response(null, { status: 404 }),
    );
    const caseEntity = recordRequests('get', '*/api/:tenant/cases/:caseId', () => new Response(null, { status: 404 }));
    await renderTab();

    await userEvent.click(page.getByRole('button', { name: 'chr1:g.1000A>G' }));

    await expect.element(page.getByRole('dialog')).toBeVisible();
    const { seq_id, task_id, locus_id } = OCCURRENCES[0];
    await expect
      .poll(() => expanded.lastUrl()?.pathname)
      .toMatch(new RegExp(`/1225/${seq_id}/${task_id}/${locus_id}/expanded$`));
    // A drawer request still in flight when the handlers reset would fail the next test.
    await expect.poll(() => caseEntity.lastUrl()?.pathname).toMatch(/\/cases\/1225$/);
  });
});

describe('Germline SNV variant drawer pedigree', () => {
  const FAMILY_MEMBERS = 'Family members';
  const MOTHER_SEQ_ID = 2;

  /** Opens the drawer of an occurrence of `occurrenceSeqId`, in a trio case whose sequencings are kept by `keepSequencing` */
  async function openDrawer(
    keepSequencing: (relationship: string) => boolean,
    occurrenceSeqId = OCCURRENCES[0].seq_id,
  ) {
    const caseEntity = (await (await httpCaseGermlineEntityApi()).json()) as CaseEntity;
    const occurrence = await (await httpGermlineOccurrenceExpandResponse()).json();
    recordRequests('post', `${OCCURRENCES_API}/list`, [{ ...OCCURRENCES[0], seq_id: occurrenceSeqId }]);
    worker.use(
      http.get('*/api/:tenant/cases/:caseId', () =>
        HttpResponse.json({
          ...caseEntity,
          sequencing_experiments: caseEntity.sequencing_experiments.filter(seq =>
            keepSequencing(seq.relationship_to_proband),
          ),
        }),
      ),
      http.get(`${OCCURRENCES_API}/:locusId/expanded`, () =>
        HttpResponse.json({
          ...occurrence,
          father_zygosity: 'WT',
          father_gq: 90,
          mother_zygosity: 'HET',
          mother_gq: 30,
        }),
      ),
      http.get(
        '*/api/:tenant/interpretations/v2/germline/:caseId/:seqId/:locusId/:transcriptId',
        () => new HttpResponse(null, { status: 404 }),
      ),
    );
    const notesCount = recordRequests('get', '*/api/:tenant/notes/:caseId/:seqId/:taskId/:locusId/count', 0);
    await renderTab();
    await userEvent.click(page.getByRole('button', { name: 'chr1:g.1000A>G' }));
    await expect.element(page.getByRole('dialog')).toBeVisible();
    // Sent once the sheet content mounts: waiting for it keeps the drawer requests inside the test.
    await expect.poll(() => notesCount.requests.length).toBeGreaterThan(0);
  }

  /** What screen readers read for each pedigree member: father, mother, then proband */
  async function pedigreeMembers() {
    const members = () =>
      page
        .getByRole('list', { name: FAMILY_MEMBERS })
        .getByRole('listitem')
        .elements()
        .map(member => member.textContent);
    await expect.poll(members).toHaveLength(3);
    return members();
  }

  it('draws the trio of the proband with each parent sample, zygosity and GQ', async () => {
    await openDrawer(() => true);

    const [father, mother, proband] = await pedigreeMembers();
    expect(father).toContain('Father, S13226, zygosity WT, GQ 90');
    expect(mother).toContain('Mother, S13225, zygosity HET, GQ 30');
    expect(proband).toContain('Proband, S13224');
  });

  it('draws a duo of the proband, the parent without sequencing as not sequenced', async () => {
    await openDrawer(relationship => relationship !== 'mother');

    const [father, mother] = await pedigreeMembers();
    expect(father).toContain('Father, S13226, zygosity WT, GQ 90');
    expect(mother).toContain('Mother, Not sequenced, female');
    expect(mother).not.toContain('zygosity');
  });

  it('shows no pedigree, and the zygosity and GQ rows, when no parent is sequenced', async () => {
    await openDrawer(relationship => relationship === 'proband');

    await expect.element(page.getByRole('dialog').getByText('GQ', { exact: true })).toBeVisible();
    expect(page.getByRole('list', { name: FAMILY_MEMBERS }).query()).toBeNull();
  });

  it('shows no pedigree on an occurrence of a parent, opened with no patient selected', async () => {
    await openDrawer(() => true, MOTHER_SEQ_ID);

    await expect.element(page.getByRole('dialog').getByText('GQ', { exact: true })).toBeVisible();
    expect(page.getByRole('list', { name: FAMILY_MEMBERS }).query()).toBeNull();
  });
});
