import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { describe, expect, it } from 'vitest';

import type { CaseEntity } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import { getDefaultSeqId, useVariantSearchParamsEffect } from './use-variant-search-params';

const CASE_ENTITY = {
  sequencing_experiments: [
    { seq_id: 1044, has_variants: false },
    { seq_id: 1045, has_variants: true },
    { seq_id: 1046, has_variants: true },
  ],
} as unknown as CaseEntity;

/** Wires the hooks as the variants tabs do, with the case loaded after the first render. */
function VariantsTab() {
  const [searchParams] = useSearchParams();
  const [caseEntity, setCaseEntity] = useState<CaseEntity>();
  const [seqId, setSeqId] = useState(getDefaultSeqId(searchParams.get('seq_id'), caseEntity));
  useEffect(() => setCaseEntity(CASE_ENTITY), []);
  useVariantSearchParamsEffect({ seqId, setSeqId, caseEntity, tasks: [], isLoading: false });
  return null;
}

async function renderTab(search: string) {
  return renderWithProviders(<VariantsTab />, {
    path: '/case/entity/:caseId',
    initialEntry: `/case/entity/1225${search}`,
  });
}

describe('Variants tab sequencing', () => {
  it.each([
    ['no seq_id in the URL', '?tab=variants'],
    ['a seq_id without variants', '?tab=variants&seq_id=1044'],
    ['a seq_id the case does not have', '?tab=variants&seq_id=9999'],
  ])('selects the first sequencing with variants for %s', async (_, search) => {
    const screen = await renderTab(search);

    await expect.poll(() => screen.router.state.location.search).toBe('?tab=variants&seq_id=1045');
  });

  it('keeps the seq_id of the URL when that sequencing has variants', async () => {
    const screen = await renderTab('?tab=variants&seq_id=1046');

    await expect.poll(() => screen.router.state.location.search).toBe('?tab=variants&seq_id=1046');
  });
});
