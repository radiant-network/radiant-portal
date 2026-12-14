import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import TreeView, { type CheckBehavior, type TreeNode } from '@/components/base/tree/tree-view';

import { StoryLabel, StorySection, StoryShowcase } from '../story-section';

type Term = { code: string; label: string; children?: Term[] };

const term = (code: string, label: string, children?: Term[]): Term => ({ code, label, children });

// HP:0012211 has two parents, so it appears twice
const abnormalRenalPhysiology = (children?: Term[]) => term('HP:0012211', 'Abnormal renal physiology', children);

const HPO: Term[] = [
  term('HP:0000118', 'Phenotypic abnormality', [
    term('HP:0000119', 'Abnormality of the genitourinary system', [
      term('HP:0000079', 'Abnormality of the urinary system', [
        term('HP:0011277', 'Abnormality of the urinary system physiology', [
          term('HP:5210135', 'Unusual genitourinary infection'),
          abnormalRenalPhysiology(),
        ]),
        term('HP:0010936', 'Abnormality of the lower urinary tract'),
        term('HP:0010935', 'Abnormality of the upper urinary tract', [
          term('HP:0000077', 'Abnormality of the kidney', [
            abnormalRenalPhysiology([
              term('HP:0000083', 'Renal insufficiency', [
                term('HP:0012622', 'Chronic kidney disease', [term('HP:0003774', 'Stage 5 chronic kidney disease')]),
              ]),
              term('HP:0011036', 'Abnormality of renal excretion'),
            ]),
            term('HP:0012210', 'Abnormal renal morphology'),
          ]),
        ]),
      ]),
      term('HP:0000078', 'Abnormality of the genital system'),
      term('HP:0007379', 'Neoplasm of the genitourinary tract'),
    ]),
    term('HP:0000598', 'Abnormality of the ear'),
    term('HP:0000707', 'Abnormality of the nervous system'),
  ]),
];

// A node id is the path of codes from the root, unique for each position of a term
const toNodes = (terms: Term[], parentId?: string): TreeNode[] =>
  terms.map(({ code, label, children }) => {
    const id = parentId ? `${parentId}/${code}` : code;
    return { id, label, description: `(${code})`, children: children && toNodes(children, id) };
  });

const NODES = toNodes(HPO);

const URINARY = 'HP:0000118/HP:0000119/HP:0000079';
const PHYSIOLOGY = `${URINARY}/HP:0011277`;
const KIDNEY = `${URINARY}/HP:0010935/HP:0000077`;

const EXPANDED = [
  'HP:0000118',
  'HP:0000118/HP:0000119',
  URINARY,
  PHYSIOLOGY,
  `${URINARY}/HP:0010935`,
  KIDNEY,
  `${KIDNEY}/HP:0012211`,
  `${KIDNEY}/HP:0012211/HP:0000083`,
  `${KIDNEY}/HP:0012211/HP:0000083/HP:0012622`,
];

const BEHAVIORS: { behavior: CheckBehavior; title: string; description: string }[] = [
  {
    behavior: 'implied',
    title: 'Implied (default)',
    description: 'Only the chosen node is checked; its descendants show as checked and cannot be changed.',
  },
  {
    behavior: 'cascade',
    title: 'Cascade',
    description: 'Checking a node checks its descendants; a parent is checked when all its children are.',
  },
  { behavior: 'independent', title: 'Independent', description: 'Each node is checked on its own.' },
];

const exampleOf = (canvasElement: HTMLElement, title: string) =>
  within(canvasElement.querySelector<HTMLElement>(`[data-example="${title}"]`)!);

const meta = {
  title: 'Components/Tree View',
  component: TreeView,
  args: {
    nodes: NODES,
    'aria-label': 'HPO terms',
    defaultExpanded: ['HP:0000118', 'HP:0000118/HP:0000119'],
    checkable: true,
  },
} satisfies Meta<typeof TreeView>;

// The default 720 px viewport cuts the capture of this long story
const TALL_SCREENSHOT = { screenshot: { viewports: { tall: [1280, 2200] } } };

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  tags: ['vitest'],
  parameters: TALL_SCREENSHOT,
  render: args => (
    <StoryShowcase>
      <StorySection title="Tree" description="Editable in the controls.">
        <TreeView {...args} />
      </StorySection>

      <StorySection title="Check behaviors" description="The checkBehavior prop. The same node is checked in each.">
        <div className="grid gap-8 lg:grid-cols-2">
          {BEHAVIORS.map(({ behavior, title, description }) => (
            <div key={behavior} data-example={behavior} className="flex flex-col gap-2">
              <StoryLabel>{title}</StoryLabel>
              <p className="text-xs text-muted-foreground">{description}</p>
              <TreeView
                nodes={NODES}
                aria-label={`HPO terms, ${title}`}
                defaultExpanded={[...EXPANDED]}
                checkable
                defaultChecked={[PHYSIOLOGY]}
                checkBehavior={behavior}
              />
            </div>
          ))}
        </div>
      </StorySection>

      <StorySection title="Without checkboxes">
        <div data-example="readonly">
          <TreeView nodes={NODES} aria-label="HPO terms, read only" defaultExpanded={['HP:0000118']} />
        </div>
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const implied = exampleOf(canvasElement, 'implied');
    const physiology = implied.getByRole('treeitem', { name: /urinary system physiology/ });
    const [impliedRenal, kidneyRenal] = implied.getAllByRole('treeitem', { name: /Abnormal renal physiology/ });

    // Implied: the chosen node, its descendants, its ancestors; the other position of HP:0012211 stays unchecked
    await expect(physiology).toHaveAttribute('aria-checked', 'true');
    await expect(impliedRenal).toHaveAttribute('aria-checked', 'true');
    await expect(implied.getByRole('treeitem', { name: /Phenotypic abnormality/ })).toHaveAttribute(
      'aria-checked',
      'mixed',
    );
    await expect(kidneyRenal).toHaveAttribute('aria-checked', 'false');

    // A node checked through its parent cannot be unchecked on its own
    await userEvent.click(impliedRenal);
    await expect(impliedRenal).toHaveAttribute('aria-checked', 'true');

    // Cascade: unchecking a child leaves its parent indeterminate
    const cascade = exampleOf(canvasElement, 'cascade');
    const cascadePhysiology = cascade.getByRole('treeitem', { name: /urinary system physiology/ });
    await userEvent.click(cascade.getAllByRole('treeitem', { name: /Abnormal renal physiology/ })[0]);
    await expect(cascadePhysiology).toHaveAttribute('aria-checked', 'mixed');

    // Without checkboxes, a click opens a node and the keyboard moves through the rows
    const readonly = exampleOf(canvasElement, 'readonly');
    const root = readonly.getByRole('treeitem', { name: /Phenotypic abnormality/ });
    await expect(root).not.toHaveAttribute('aria-checked');
    await expect(root).toHaveAttribute('aria-expanded', 'true');

    root.focus();
    await userEvent.keyboard('{ArrowDown}');
    const genitourinary = readonly.getByRole('treeitem', { name: /genitourinary system/ });
    await expect(genitourinary).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(genitourinary).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(genitourinary).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(root).toHaveFocus();
  },
};
