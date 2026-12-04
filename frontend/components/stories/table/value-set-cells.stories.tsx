import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import BadgeListCell from '@/components/base/data-table/cells/badge-list-cell';
import ExperimentalStrategyCell from '@/components/base/data-table/cells/experimental-strategy-code-cell';
import RelationshipToProbandCell from '@/components/base/data-table/cells/relationship-to-proband-cell';
import { useI18n } from '@/components/hooks/i18n';

import { StoryLabel, StorySection } from '../story-section';

const RELATIONSHIPS = ['proband', 'mother', 'father'];
const STRATEGIES = ['wgs', 'wxs'];
const RELATIONSHIP_CELLS = ['ftwinbro', 'relationship_x'];

function ValueSetCells() {
  const { t } = useI18n();

  return (
    <StorySection title="Value set cells">
      <div className="flex flex-col gap-3">
        <StoryLabel>BadgeListCell (relationships)</StoryLabel>
        <BadgeListCell variant="outline" badges={RELATIONSHIPS.map(code => t(`common.relationships.${code}`, code))} />
        <StoryLabel>RelationshipToProbandCell</StoryLabel>
        <div className="flex gap-2">
          {RELATIONSHIP_CELLS.map(code => (
            <RelationshipToProbandCell key={code} relationship={code} />
          ))}
        </div>
        <StoryLabel>ExperimentalStrategyCell</StoryLabel>
        <div className="flex gap-2">
          {STRATEGIES.map(code => (
            <ExperimentalStrategyCell key={code} code={code} />
          ))}
        </div>
      </div>
    </StorySection>
  );
}

const expectCells = async (canvasElement: HTMLElement, relationships: string[], strategies: string[]) => {
  const canvas = within(canvasElement);
  for (const label of relationships) {
    await expect(canvas.getByText(label, { exact: true })).toBeVisible();
  }
  for (const [index, code] of STRATEGIES.entries()) {
    const trigger = canvas.getByRole('button', { name: code });
    await userEvent.hover(trigger);
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(strategies[index]);
    await userEvent.unhover(trigger);
  }
};

const meta = {
  title: 'Features/Data Table/Value Set Cells',
  component: BadgeListCell,
  tags: ['vitest'],
  render: () => <ValueSetCells />,
} satisfies Meta<typeof BadgeListCell>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expectCells(
      canvasElement,
      ['Proband', 'Mother', 'Father', 'Fraternal Twin Brother', 'relationship_x'],
      ['Whole Genome Sequencing', 'Whole Exome Sequencing'],
    );
  },
};

export const French: Story = {
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectCells(
      canvasElement,
      ['Cas index', 'Mère', 'Père', 'Frère jumeau fraternel', 'relationship_x'],
      ['Séquençage du génome entier', "Séquençage de l'exome entier"],
    );
  },
};
