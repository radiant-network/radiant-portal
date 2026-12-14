import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { type GenePanelCondition, GetGermlineVariantConditionsPanelTypeEnum } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import { cellOf, renderTableRows } from '@/components/tests/table-row';

import { getConditionPhenotypeColumns } from './table-settings';

const COLUMNS = ['panel_name', 'inheritance_code', 'panel_id'];

const CONDITION = {
  panel_name: 'Febrile seizures, familial, 4',
  inheritance_code: ['AD'],
  panel_id: '604352',
} as GenePanelCondition;

const UNSPECIFIED_CONDITION = {
  panel_name: 'Abnormal electroretinogram',
  panel_id: 'HP:0000512',
} as GenePanelCondition;

function renderRows(
  panelType: GetGermlineVariantConditionsPanelTypeEnum = GetGermlineVariantConditionsPanelTypeEnum.Omim,
  language = 'en',
) {
  return renderTableRows(
    getConditionPhenotypeColumns(i18n.getFixedT(language), panelType),
    [CONDITION, UNSPECIFIED_CONDITION],
    COLUMNS,
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Condition and phenotype table row', () => {
  it('shows the condition', async () => {
    const screen = await renderRows();

    await expect
      .element(cellOf(screen, 'panel_name').getByText('Febrile seizures, familial, 4', { exact: true }))
      .toBeInTheDocument();
  });

  it.each([
    ['en', 'Autosomal Dominant', 'Unspecified'],
    ['fr', 'Dominant Autosomique', 'Indéterminée'],
  ])(
    'shows the inheritance in an outline badge with its name in a tooltip, or unspecified (%s)',
    async (language, name, unspecified) => {
      await i18n.changeLanguage(language);
      const screen = await renderRows(GetGermlineVariantConditionsPanelTypeEnum.Omim, language);
      const badge = cellOf(screen, 'inheritance_code').getByText('AD', { exact: true });

      await expect.element(badge).toHaveClass('border');
      await expect
        .element(cellOf(screen, 'inheritance_code', 1).getByText(unspecified, { exact: true }))
        .toBeInTheDocument();
      await userEvent.hover(badge);
      await expect.element(page.getByRole('tooltip')).toHaveTextContent(name);
    },
  );

  it.each([
    [GetGermlineVariantConditionsPanelTypeEnum.Omim, 'https://www.omim.org/entry/604352'],
    [GetGermlineVariantConditionsPanelTypeEnum.Orphanet, 'https://www.orpha.net/en/disease/detail/604352'],
    [GetGermlineVariantConditionsPanelTypeEnum.Hpo, 'https://hpo.jax.org/app/browse/term/604352'],
  ])('links the %s condition to its source', async (panelType, href) => {
    const screen = await renderRows(panelType);

    await expect
      .element(cellOf(screen, 'panel_id').getByRole('link', { name: /604352/ }))
      .toHaveAttribute('href', href);
  });
});
