import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { type GenePanelCondition, GetGermlineVariantConditionsPanelTypeEnum } from '@/api/api';
import { Accordion } from '@/components/base/shadcn/accordion';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { columnTexts, sortBy as sortTableBy } from '@/components/tests/table-sort';

import GeneAccordionItem from './gene-accordion-item';

const CONDITIONS = ['Bbb', 'Aaa', 'Ccc'].map(
  (name, index) => ({ panel_name: name, panel_id: `${index}` }) as GenePanelCondition,
);

const TABLE = '#ADGRV1-condition-phenotype-table';

describe('Gene accordion item sort', () => {
  it('sorts the conditions by name, ascending then descending', async () => {
    await renderWithProviders(
      <Accordion type="multiple" defaultValue={['ADGRV1']}>
        <GeneAccordionItem
          symbol="ADGRV1"
          panelType={GetGermlineVariantConditionsPanelTypeEnum.Omim}
          conditions={CONDITIONS}
        />
      </Accordion>,
    );
    await expect.element(page.getByText('Ccc', { exact: true })).toBeInTheDocument();

    await sortTableBy(TABLE, 'Condition');
    await expect.poll(() => columnTexts(TABLE)).toEqual(['Aaa', 'Bbb', 'Ccc']);
    await sortTableBy(TABLE, 'Condition');
    await expect.poll(() => columnTexts(TABLE)).toEqual(['Ccc', 'Bbb', 'Aaa']);
  });
});
