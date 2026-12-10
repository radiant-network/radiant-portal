import { describe, expect, it } from 'vitest';

import {
  GetGermlineVariantInternalFrequenciesSequencingTypeEnum,
  GetGermlineVariantInternalFrequenciesSplitEnum,
  type InternalFrequenciesSplitBy,
} from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getMyNetworkColumns } from './table-settings';

const FREQUENCY_COLUMNS = ['frequencies.pc_all', 'frequencies.pc_affected', 'frequencies.pc_non_affected'];
const HOMOZYGOTE_COLUMNS = ['frequencies.hom_all', 'frequencies.hom_affected', 'frequencies.hom_non_affected'];
const COLUMNS = ['split_value_code', ...FREQUENCY_COLUMNS, ...HOMOZYGOTE_COLUMNS];

const SPLIT = {
  split_value_code: 'MONDO:0700092',
  split_value_name: 'neurodevelopmental disorder',
  frequencies: {
    pc_all: 2,
    pn_all: 3,
    pf_all: 2 / 3,
    hom_all: 1,
    pc_affected: 2,
    pn_affected: 2,
    pf_affected: 1,
    hom_affected: 1,
    pc_non_affected: 0,
    pn_non_affected: 1,
    pf_non_affected: 0,
    hom_non_affected: 0,
  },
} as InternalFrequenciesSplitBy;

const EMPTY_SPLIT = { frequencies: {} } as InternalFrequenciesSplitBy;

function renderRows() {
  return renderTableRows(
    getMyNetworkColumns(
      i18n.getFixedT('en'),
      GetGermlineVariantInternalFrequenciesSplitEnum.PrimaryCondition,
      GetGermlineVariantInternalFrequenciesSequencingTypeEnum.Wgs,
    ),
    [SPLIT, EMPTY_SPLIT],
    COLUMNS,
  );
}

describe('My Network table row', () => {
  it('links the primary condition to its ontology, without its code', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'split_value_code').getByRole('link', { name: 'neurodevelopmental disorder' }))
      .toHaveAttribute('href', 'http://purl.obolibrary.org/obo/MONDO_0700092');
    await expect.element(cellOf(screen, 'split_value_code')).not.toHaveTextContent('MONDO:0700092');
  });

  it.each([
    ['frequencies.pc_all', '2/3 (6.67e-1)'],
    ['frequencies.pc_affected', '2/2 (1.00e+0)'],
    ['frequencies.pc_non_affected', '0/1'],
  ])('shows the carriers out of the patients in %s, with the frequency when it is not 0', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each([
    ['frequencies.hom_all', '1'],
    ['frequencies.hom_affected', '1'],
    ['frequencies.hom_non_affected', '0'],
  ])('shows the homozygotes in %s', async (id, text) => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id).getByText(text, { exact: true })).toBeInTheDocument();
  });

  it.each(COLUMNS)('shows the empty-value marker in %s when the split has no value', async id => {
    const screen = await renderRows();

    await expect.element(cellOf(screen, id, 1).getByText('-', { exact: true })).toBeInTheDocument();
  });
});
