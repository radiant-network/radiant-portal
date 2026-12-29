import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { SearchIcon } from 'lucide-react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Input } from '@/components/base/shadcn/input';
import { buildTree, type OntologyTerm } from '@/components/base/tree/libs/tree-build';
import { flattenTree } from '@/components/base/tree/libs/tree-checks';
import { filterTree } from '@/components/base/tree/libs/tree-search';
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

const SYSTEMS = [
  'kidney',
  'heart',
  'liver',
  'lung',
  'ear',
  'eye',
  'skin',
  'brain',
  'bone',
  'muscle',
  'blood',
  'thyroid',
];
const FEATURES = ['morphology', 'physiology', 'function', 'development', 'size', 'position', 'structure', 'histology'];
const LARGE_ROOT_ID = 'HP:0000118';
const LARGE_TERM_COUNT = 700;

const largeTermId = (index: number) => (index === 0 ? LARGE_ROOT_ID : `HP:${1000000 + index}`);

// Each term hangs under one or two earlier terms: a DAG of about 2,000 positions
function syntheticOntology(): OntologyTerm[] {
  let seed = 7;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pickParent = (below: number) => Math.floor(random() ** 1.22 * below);

  const terms: OntologyTerm[] = [{ id: LARGE_ROOT_ID, name: 'Phenotypic abnormality', parents: [] }];
  for (let index = 1; index < LARGE_TERM_COUNT; index++) {
    const parents = new Set([pickParent(index)]);
    if (random() < 0.2) parents.add(pickParent(index));
    const system = SYSTEMS[index % SYSTEMS.length];
    const feature = FEATURES[Math.floor(index / SYSTEMS.length) % FEATURES.length];
    terms.push({
      id: largeTermId(index),
      name: `Abnormality of the ${system} ${feature}`,
      parents: [...parents].map(largeTermId),
    });
  }
  return terms;
}

let largeOntology: { nodes: TreeNode[]; positions: number } | undefined;

const getLargeOntology = () => {
  if (!largeOntology) {
    const nodes = buildTree(syntheticOntology(), LARGE_ROOT_ID);
    largeOntology = { nodes, positions: flattenTree(nodes).length };
  }
  return largeOntology;
};

function LargeTreeExample() {
  const { nodes, positions } = getLargeOntology();
  const rootIds = nodes.map(node => node.id);
  const [visibleNodes, setVisibleNodes] = useState(nodes);
  const [expanded, setExpanded] = useState(rootIds);

  const search = (query: string) => {
    const result = filterTree(nodes, query);
    setVisibleNodes(result.nodes);
    setExpanded(query.trim() ? result.expandedIds : rootIds);
  };

  return (
    <div data-example="large" className="flex w-full max-w-2xl flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        {positions.toLocaleString('en')} positions of {LARGE_TERM_COUNT.toLocaleString('en')} terms, some under several
        parents. Only the rows in view are in the page.
      </p>
      <Input
        type="search"
        size="sm"
        startIcon={SearchIcon}
        placeholder="Search a term or a code"
        aria-label="Search HPO terms"
        onChange={event => search(event.target.value)}
      />
      <TreeView
        nodes={visibleNodes}
        aria-label="HPO terms, large tree"
        expanded={expanded}
        onExpandedChange={setExpanded}
        checkable
        className="h-96 rounded-md border"
      />
    </div>
  );
}

function SingleSelectionExample() {
  const [selectedId, setSelectedId] = useState('HP:0000118/HP:0000598');

  return (
    <div data-example="single" className="w-full">
      <TreeView
        nodes={NODES}
        aria-label="HPO terms, single selection"
        defaultExpanded={['HP:0000118']}
        selected={[selectedId]}
        onSelect={node => setSelectedId(node.id)}
      />
    </div>
  );
}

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
const TALL_SCREENSHOT = { screenshot: { viewports: { tall: [1280, 3400] } } };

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

      <StorySection
        title="Large tree"
        description="Rows are measured and rendered only in view; the search opens the tree on the matches."
      >
        <LargeTreeExample />
      </StorySection>

      <StorySection title="Without checkboxes">
        <div data-example="readonly" className="w-full">
          <TreeView nodes={NODES} aria-label="HPO terms, read only" defaultExpanded={['HP:0000118']} />
        </div>
      </StorySection>

      <StorySection title="Single selection" description="The selected and onSelect props, without checkboxes.">
        <SingleSelectionExample />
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
    await expect(root).not.toHaveAttribute('aria-selected');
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

    // Single selection: a click, or Enter on a leaf, selects one row; the chevron only opens it
    const single = exampleOf(canvasElement, 'single');
    const ear = single.getByRole('treeitem', { name: /Abnormality of the ear/ });
    const nervous = single.getByRole('treeitem', { name: /nervous system/ });
    await expect(ear).toHaveAttribute('aria-selected', 'true');

    await userEvent.click(nervous);
    await expect(nervous).toHaveAttribute('aria-selected', 'true');
    await expect(ear).toHaveAttribute('aria-selected', 'false');

    await userEvent.keyboard('{ArrowUp}{Enter}');
    await expect(ear).toHaveAttribute('aria-selected', 'true');
    await expect(nervous).toHaveAttribute('aria-selected', 'false');

    const parent = single.getByRole('treeitem', { name: /genitourinary system/ });
    await userEvent.click(parent.querySelector('[data-slot="tree-toggle"]')!);
    await expect(parent).toHaveAttribute('aria-expanded', 'true');
    await expect(parent).toHaveAttribute('aria-selected', 'false');

    // Large tree: a search opens the tree on the matches, and few rows are in the page
    const large = exampleOf(canvasElement, 'large');
    const { positions } = getLargeOntology();
    await expect(large.getAllByRole('treeitem').length).toBeLessThan(positions / 10);

    await userEvent.type(large.getByRole('searchbox', { name: 'Search HPO terms' }), 'kidney');
    await waitFor(() => expect(large.getAllByRole('treeitem', { name: /kidney/i }).length).toBeGreaterThan(0));
    await expect(large.getByRole('treeitem', { name: /Phenotypic abnormality/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(large.getAllByRole('treeitem').length).toBeLessThan(positions / 10);

    // The keyboard reaches a row outside the page by scrolling to it
    large.getAllByRole('treeitem')[0].focus();
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(Number(document.activeElement?.getAttribute('data-index'))).toBeGreaterThan(30));
    await expect(large.getAllByRole('treeitem').length).toBeLessThan(positions / 10);
  },
};
