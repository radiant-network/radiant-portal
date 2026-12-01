import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { ApplicationId, type PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import BioinformaticsCard from './bioinformatics-card';

const config = {
  variant_entity: { app_id: ApplicationId.variant_entity },
  admin: { admin_code: 'admin', app_id: ApplicationId.admin },
  portal: { name: '', default_language: 'en', navigation: {} },
} as unknown as PortalConfig;

function LocationSearch() {
  const { search } = useLocation();
  return <output data-testid="location-search">{search}</output>;
}

describe('Bioinformatics card', () => {
  it('opens the Files tab from the View Files button', async () => {
    const screen = await renderWithProviders(
      <>
        <BioinformaticsCard tasks={[]} />
        <LocationSearch />
      </>,
      { config },
    );

    await userEvent.click(screen.getByRole('button', { name: 'View Files' }));

    await expect.element(screen.getByTestId('location-search')).toHaveTextContent('?tab=files');
  });
});
