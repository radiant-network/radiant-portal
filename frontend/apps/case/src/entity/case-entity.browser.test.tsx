import { delay, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import CaseEntity from './case-entity';

describe('Case entity tabs', () => {
  it('opens the Details tab when the URL names no tab', async () => {
    worker.use(http.get('*/api/:tenant/cases/:caseId', () => delay('infinite')));
    const screen = await renderWithProviders(<CaseEntity />, {
      path: '/case/entity/:caseId',
      initialEntry: '/case/entity/1225',
    });

    await expect.element(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => screen.router.state.location.search).toBe('?tab=details');
  });
});
