import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseTask } from '@/api/api';
import { renderWithProviders } from '@/components/tests/render-with-providers';

import BioinformaticsCard from './bioinformatics-card';

const LONG_TYPE = 'Somatic Variant Calling by Tumor-Only Sample';

const TASKS = [
  { id: 11214, type_code: 'tumor_only_variant_calling', patients: ['proband'], created_on: '2028-08-27' },
] as unknown as CaseTask[];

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

  it('truncates a long task type within its column and shows it in a tooltip', async () => {
    const screen = await renderWithProviders(
      <div className="w-[640px]">
        <BioinformaticsCard tasks={TASKS} />
      </div>,
    );

    const type = screen.getByText(LONG_TYPE);
    await expect.element(type).toBeInTheDocument();
    const element = type.element() as HTMLElement;
    const cell = element.closest('td')!;
    expect(element.scrollWidth, 'the type is cut').toBeGreaterThan(element.clientWidth);
    expect(element.getBoundingClientRect().right, 'the type stays in its column').toBeLessThanOrEqual(
      cell.getBoundingClientRect().right,
    );

    await userEvent.hover(type);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(LONG_TYPE);
  });
});
