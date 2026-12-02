import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { renderWithProviders } from '@/components/tests/render-with-providers';

import BioinformaticsCard from './bioinformatics-card';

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
    );

    await userEvent.click(screen.getByRole('button', { name: 'View Files' }));

    await expect.element(screen.getByTestId('location-search')).toHaveTextContent('?tab=files');
  });
});
