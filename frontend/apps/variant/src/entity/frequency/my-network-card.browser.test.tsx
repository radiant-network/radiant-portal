import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { InternalFrequencies, InternalFrequenciesSplitBy } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';
import { columnTexts, sortBy as sortTableBy } from '@/components/tests/table-sort';

import MyNetworkCard from './my-network-card';

const GLOBAL_FREQUENCIES: Record<string, InternalFrequencies> = {
  wgs: { pc_all: 2, pn_all: 3, pf_all: 2 / 3 },
  wxs: { pc_all: 0, pn_all: 5, pf_all: 0 },
};

const split = (
  name: string,
  [pcAll, homAll, pcAffected, homAffected, pcNonAffected, homNonAffected]: number[],
): InternalFrequenciesSplitBy => ({
  split_value_code: `MONDO:${name}`,
  split_value_name: name,
  frequencies: {
    pc_all: pcAll,
    pn_all: 10,
    hom_all: homAll,
    pc_affected: pcAffected,
    pn_affected: 10,
    hom_affected: homAffected,
    pc_non_affected: pcNonAffected,
    pn_non_affected: 10,
    hom_non_affected: homNonAffected,
  },
});

const SPLITS = [split('Bbb', [2, 2, 3, 1, 3, 1]), split('Ccc', [1, 3, 1, 3, 1, 0]), split('Aaa', [3, 1, 2, 2, 2, 1])];

const TABLE = '#primary_condition_tab';
const conditions = () => columnTexts(TABLE, 0);
const sortBy = (label: string, occurrence?: number) => sortTableBy(TABLE, label, occurrence);

beforeEach(() => {
  worker.use(
    http.get('*/api/:tenant/variants/germline/:locusId/internal_frequencies/global', ({ request }) =>
      HttpResponse.json(GLOBAL_FREQUENCIES[new URL(request.url).searchParams.get('sequencing_type')!]),
    ),
    http.get('*/api/:tenant/variants/germline/:locusId/internal_frequencies', () =>
      HttpResponse.json({ split_rows: SPLITS }),
    ),
  );
});

afterEach(async () => {
  await i18n.changeLanguage('en');
});

async function renderCard() {
  const screen = await renderWithProviders(
    <SWRConfig value={{ provider: () => new Map() }}>
      <MyNetworkCard />
    </SWRConfig>,
    { path: '/variants/entity/:locusId', initialEntry: '/variants/entity/-7757831234369093632' },
  );
  await expect.element(page.getByText('Ccc', { exact: true })).toBeInTheDocument();
  return screen;
}

const headerGroups = () =>
  Array.from(document.querySelectorAll(`${TABLE} thead tr:first-child th`)).map(th => th.textContent?.trim());

const sequencingType = (type: string) =>
  document.querySelector<HTMLElement>(`[data-cy="my-network-sequencing-type-${type}"]`)!;

describe('My Network card sequencing type', () => {
  it('selects WGS when no WXS patient carries the variant', async () => {
    await renderCard();

    await expect.poll(() => sequencingType('wgs').getAttribute('data-state')).toBe('active');
  });

  it.each([
    ['en', 'No whole exome sequencing for this variant in the network.'],
    ['fr', "Aucun séquençage de l'exome entier pour ce variant dans le réseau."],
  ])('disables WXS when no WXS patient carries the variant, and says why (%s)', async (language, tooltip) => {
    await i18n.changeLanguage(language);
    await renderCard();

    expect(sequencingType('wxs')).toBeDisabled();
    await userEvent.hover(sequencingType('wxs').parentElement!);
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(tooltip);
  });

  it.each([
    ['en', ['All Patients (WGS)', 'Affected Patients (WGS)', 'Non-Affected Patients (WGS)']],
    ['fr', ['Tous les patients (WGS)', 'Patients atteints (WGS)', 'Patients non atteints (WGS)']],
  ])('names the header groups after the selected sequencing type (%s)', async (language, groups) => {
    await i18n.changeLanguage(language);
    await renderCard();

    await expect.poll(headerGroups).toEqual(['', ...groups]);
  });
});

describe('My Network card sort', () => {
  it('sorts the rows by Primary Condition, ascending then descending', async () => {
    await renderCard();

    await sortBy('Primary Condition');
    await expect.poll(conditions).toEqual(['Aaa', 'Bbb', 'Ccc']);
    await sortBy('Primary Condition');
    await expect.poll(conditions).toEqual(['Ccc', 'Bbb', 'Aaa']);
  });

  it.each([
    ['Frequency', 0, ['Aaa', 'Bbb', 'Ccc'], ['Ccc', 'Bbb', 'Aaa']],
    ['Homozygotes', 0, ['Ccc', 'Bbb', 'Aaa'], ['Aaa', 'Bbb', 'Ccc']],
    ['Frequency', 1, ['Bbb', 'Aaa', 'Ccc'], ['Ccc', 'Aaa', 'Bbb']],
    ['Homozygotes', 1, ['Ccc', 'Aaa', 'Bbb'], ['Bbb', 'Aaa', 'Ccc']],
    ['Frequency', 2, ['Bbb', 'Aaa', 'Ccc'], ['Ccc', 'Aaa', 'Bbb']],
    ['Homozygotes', 2, ['Bbb', 'Aaa', 'Ccc'], ['Ccc', 'Bbb', 'Aaa']],
  ])(
    'sorts the rows by %s of header group %i, descending then ascending',
    async (label, group, descending, ascending) => {
      await renderCard();

      await sortBy(label, group);
      await expect.poll(conditions).toEqual(descending);
      await sortBy(label, group);
      await expect.poll(conditions).toEqual(ascending);
    },
  );

  it('sorts on a second column within the ties of the first', async () => {
    await renderCard();

    await sortBy('Homozygotes', 2);
    await sortBy('Primary Condition');

    await expect.poll(conditions).toEqual(['Aaa', 'Bbb', 'Ccc']);
  });
});
