import { useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CaseTask } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getBioinformaticsColumns } from './tables/bioinformatics-table-settings';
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

const ROW_TASKS = [
  {
    id: 1175,
    type_code: 'alignment_germline_variant_calling',
    patients: ['proband', 'mother'],
    created_on: '2026-08-20T12:00:00Z',
  },
  { id: 1176 },
] as unknown as CaseTask[];

function renderRows(language = 'en') {
  return renderTableRows(getBioinformaticsColumns(i18n.getFixedT(language)), ROW_TASKS, [
    'id',
    'type_name',
    'patients',
    'created_on',
  ]);
}

describe('Bioinformatics table row', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it.each([
    ['id', '1175'],
    ['created_on', '2026-08-20'],
  ])('shows the value of %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['en', 'Genome Alignment and Germline Variant Calling'],
    ['fr', 'Alignement du génome et détection des variants germinaux'],
  ])('shows the task type in a secondary badge (%s)', async (language, label) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);
    const type = cellOf(screen, 'type_name').getByText(label, { exact: true });

    await expect.element(type).toBeInTheDocument();
    expect(type.element().closest('.bg-secondary')).not.toBeNull();
  });

  it.each([
    ['en', ['Proband', 'Mother']],
    ['fr', ['Cas index', 'Mère']],
  ])('shows each patient in an outline badge (%s)', async (language, labels) => {
    await i18n.changeLanguage(language);
    const screen = await renderRows(language);

    for (const label of labels) {
      await expect.element(cellOf(screen, 'patients').getByText(label, { exact: true })).toHaveClass('border');
    }
  });

  it.each(['type_name', 'patients', 'created_on'])(
    'shows the empty-value marker in %s when the task has no value',
    async id => {
      const screen = await renderRows();

      await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
    },
  );
});
