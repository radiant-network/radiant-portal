import type { ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import PedigreeDiagram, { type PedigreeMember } from '@/components/base/pedigree/pedigree-diagram';
import SliderOccurrenceDetailsCard from '@/components/base/slider/slider-occurrence-details-card';

const DRAWER_WIDTH = 768;
const NARROW_WIDTH = 575;
const AD_DNV = 'AD DNV';
const EMPTY_VALUE = '-';

const FATHER: PedigreeMember = {
  key: 'father',
  label: 'Father',
  sublabel: 'DM189236',
  sex: 'male',
  isSequenced: true,
  zygosity: 'WT',
  genotypeQuality: 99,
};
const MOTHER: PedigreeMember = {
  key: 'mother',
  label: 'Mother',
  sublabel: 'DM189235',
  sex: 'female',
  isSequenced: true,
  zygosity: 'WT',
  genotypeQuality: 15,
};
const PROBAND: PedigreeMember = {
  key: 'proband',
  label: 'Proband',
  sublabel: 'DM189234',
  sex: 'male',
  isProband: true,
  isAffected: true,
  isSequenced: true,
  zygosity: 'HET',
  genotypeQuality: 99,
};

type CardProps = ComponentProps<typeof SliderOccurrenceDetailsCard>;

const rowLabelElements = (canvasElement: HTMLElement, title: string) => {
  const heading = within(canvasElement).getByRole('heading', { name: title });
  return Array.from(heading.parentElement!.querySelectorAll('.justify-between > :first-child'));
};

/** Labels of the rows of the section titled `title`, in order */
const rowLabels = (canvasElement: HTMLElement, title: string) =>
  rowLabelElements(canvasElement, title).map(label => label.textContent?.trim());

/** Values of the rows of the section titled `title`, in order */
const rowValues = (canvasElement: HTMLElement, title: string) =>
  rowLabelElements(canvasElement, title).map(label => label.nextElementSibling?.textContent?.trim());

/** Text of the value of the row labelled `label` */
const rowValue = (canvasElement: HTMLElement, label: string) =>
  within(canvasElement).getByText(label, { exact: true }).nextElementSibling?.textContent?.trim();

/** Titles of the card sections, in order */
const sectionTitles = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll('h4')).map(heading => heading.textContent);

const meta = {
  title: 'Features/Sliders/Occurrence Details Card',
  component: SliderOccurrenceDetailsCard,
  tags: ['vitest'],
  args: {
    caseId: 1,
    seqId: 1,
    locus: '5-141178734-GTC-G',
    start: 141178734,
    chromosome: '5',
    zygosity: 'HET',
    genotype_quality: 99,
    filter: 'PASS',
    quality_depth: 14.2,
    ad_alt: 10,
    ad_total: 27,
  },
  parameters: {
    screenshot: { fullWidth: true },
    design: {
      type: 'figma',
      url: 'https://www.figma.com/design/59etT0ZholeRqPo4cpGhB6/Variant-Occurence?node-id=4630-141557',
    },
  },
  render: args => (
    <div style={{ width: DRAWER_WIDTH }}>
      <SliderOccurrenceDetailsCard {...args} />
    </div>
  ),
} satisfies Meta<typeof SliderOccurrenceDetailsCard>;

export default meta;

type Story = StoryObj<typeof meta>;

const trioArgs: Partial<CardProps> = {
  layout: 'trio',
  transmission: 'autosomal_dominant_de_novo',
  parental_origin: 'DENOVO',
  pedigree: <PedigreeDiagram father={FATHER} mother={MOTHER} offspring={[PROBAND]} />,
};

async function expectTrio(
  canvasElement: HTMLElement,
  labels: {
    members: string;
    inheritance: string;
    metrics: string;
    rows: string[];
    metricRows: string[];
    origin: string;
    mode: string;
  },
) {
  const canvas = within(canvasElement);
  await expect(canvas.getByRole('list', { name: labels.members })).toBeInTheDocument();
  await expect(sectionTitles(canvasElement)).toEqual([labels.inheritance, labels.metrics]);
  await expect(rowLabels(canvasElement, labels.inheritance)).toEqual(labels.rows);
  await expect(rowLabels(canvasElement, labels.metrics)).toEqual(labels.metricRows);
  await expect(rowValue(canvasElement, labels.rows[0])).toBe(AD_DNV);
  await expect(rowValue(canvasElement, labels.rows[1])).toBe(labels.origin);

  const modeBadge = canvas.getByRole('button', { name: AD_DNV });
  const tooltip = () => within(document.body).queryByRole('tooltip');
  modeBadge.focus();
  await waitFor(() => expect(tooltip()).toHaveTextContent(labels.mode));
  modeBadge.blur();
  await waitFor(() => expect(tooltip()).toBeNull());

  await userEvent.hover(modeBadge);
  await waitFor(() => expect(tooltip()).toHaveTextContent(labels.mode));
}

export const Trio: Story = {
  args: trioArgs,
  play: async ({ canvasElement }) => {
    await expectTrio(canvasElement, {
      members: 'Family members',
      inheritance: 'Inheritance',
      metrics: 'Metrics',
      rows: ['Mode', 'Origin'],
      metricRows: ['Filter', 'Quality Depth', 'Allele Depth ALT', 'Total Depth ALT + REF'],
      origin: 'De Novo',
      mode: 'Autosomal Dominant De Novo',
    });
  },
};

export const TrioFrench: Story = {
  ...Trio,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectTrio(canvasElement, {
      members: 'Membres de la famille',
      inheritance: 'Héritabilité',
      metrics: 'Métriques',
      rows: ['Transmission', 'Origine'],
      metricRows: ['Filtre', 'Profondeur qualité', 'Profondeur allélique ALT', 'Profondeur totale ALT + REF'],
      origin: 'De novo',
      mode: 'Dominant autosomique de novo',
    });
  },
};

export const TrioNarrow: Story = {
  args: trioArgs,
  render: args => (
    <div style={{ width: NARROW_WIDTH }}>
      <SliderOccurrenceDetailsCard {...args} />
    </div>
  ),
};

async function expectSolo(
  canvasElement: HTMLElement,
  labels: { inheritance: string; metrics: string; rows: string[]; metricRows: string[] },
) {
  await expect(within(canvasElement).queryByRole('list')).toBeNull();
  await expect(rowLabels(canvasElement, labels.inheritance)).toEqual(labels.rows);
  await expect(rowLabels(canvasElement, labels.metrics)).toEqual(labels.metricRows);
  await expect(rowValue(canvasElement, labels.rows[0])).toBe('HET');
  await expect(rowValue(canvasElement, labels.rows[1])).toBe(EMPTY_VALUE);
  await expect(rowValue(canvasElement, labels.rows[2])).toBe(EMPTY_VALUE);
}

export const Solo: Story = {
  args: { layout: 'trio' },
  play: async ({ canvasElement }) => {
    await expectSolo(canvasElement, {
      inheritance: 'Inheritance',
      metrics: 'Metrics',
      rows: ['Zygosity', 'Mode', 'Origin'],
      metricRows: ['Filter', 'GQ', 'Quality Depth', 'Allele Depth ALT', 'Total Depth ALT + REF'],
    });
  },
};

export const SoloFrench: Story = {
  ...Solo,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectSolo(canvasElement, {
      inheritance: 'Héritabilité',
      metrics: 'Métriques',
      rows: ['Zygosité', 'Transmission', 'Origine'],
      metricRows: ['Filtre', 'QG', 'Profondeur qualité', 'Profondeur allélique ALT', 'Profondeur totale ALT + REF'],
    });
  },
};

export const UnknownCodes: Story = {
  args: { layout: 'trio', transmission: 'new_mode', parental_origin: 'NEW_ORIGIN' },
  parameters: { screenshot: false },
  play: async ({ canvasElement }) => {
    await expect(rowValue(canvasElement, 'Mode')).toBe('New mode');
    await expect(rowValue(canvasElement, 'Origin')).toBe('New origin');
  },
};

const PARENTAL_ORIGIN_CODES = [
  'DENOVO',
  'MOTHER',
  'FATHER',
  'BOTH',
  'AMBIGUOUS',
  'POSSIBLE_DENOVO',
  'POSSIBLE_MOTHER',
  'POSSIBLE_FATHER',
  'UNKNOWN',
];

/** One trio card per parental origin code, in the order of `PARENTAL_ORIGIN_CODES` */
const parentalOriginsMeta: Partial<Story> = {
  args: { layout: 'trio' },
  parameters: { screenshot: false },
  render: args => (
    <div style={{ width: DRAWER_WIDTH }}>
      {PARENTAL_ORIGIN_CODES.map(code => (
        <SliderOccurrenceDetailsCard key={code} {...args} parental_origin={code} />
      ))}
    </div>
  ),
};

/** Values of every row labelled `label`, in order */
const valuesLabelled = (canvasElement: HTMLElement, label: string) =>
  within(canvasElement)
    .getAllByText(label, { exact: true })
    .map(element => element.nextElementSibling?.textContent?.trim());

export const ParentalOrigins: Story = {
  ...parentalOriginsMeta,
  play: async ({ canvasElement }) => {
    await expect(valuesLabelled(canvasElement, 'Origin')).toEqual([
      'De Novo',
      'Maternal',
      'Paternal',
      'Biparental',
      'Ambiguous',
      'Suspected De Novo',
      'Suspected Maternal',
      'Suspected Paternal',
      'Unknown',
    ]);
  },
};

export const ParentalOriginsFrench: Story = {
  ...parentalOriginsMeta,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expect(valuesLabelled(canvasElement, 'Origine')).toEqual([
      'De novo',
      'Maternel',
      'Paternel',
      'Biparental',
      'Non déterminé',
      'De novo présumé',
      'Maternel présumé',
      'Paternel présumé',
      'Inconnu',
    ]);
  },
};

/** The cards that keep their layout, with the trio's mode and origin badges: the somatic one, and the default one */
async function expectUnchangedCard(
  canvasElement: HTMLElement,
  labels: { headings: string[]; inheritance: string; rows: string[]; origin: string },
) {
  await expect(sectionTitles(canvasElement)).toEqual(labels.headings);
  await expect(rowLabels(canvasElement, labels.inheritance)).toEqual(labels.rows);
  await expect(rowValues(canvasElement, labels.inheritance)).toEqual(['HET', AUTOSOMAL_DOMINANT, labels.origin]);
}

const AUTOSOMAL_DOMINANT = 'AD';

const EN_INHERITANCE_ROWS = ['Zygosity', 'Inheritance', 'Parental Origin'];
const FR_INHERITANCE_ROWS = ['Zygosité', 'Héritabilité', 'Origine parentale'];

export const Default: Story = {
  args: {
    relationshipToProband: 'proband',
    father_calls: [0, 1],
    mother_calls: [1, 1],
    transmission: 'autosomal_dominant',
    parental_origin: 'MOTHER',
  },
  play: async ({ canvasElement }) => {
    await expectUnchangedCard(canvasElement, {
      headings: ['Inheritance', 'Family', 'Metrics'],
      inheritance: 'Inheritance',
      rows: EN_INHERITANCE_ROWS,
      origin: 'Maternal',
    });
  },
};

export const DefaultFrench: Story = {
  ...Default,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectUnchangedCard(canvasElement, {
      headings: ['Héritabilité', 'Famille', 'Métriques'],
      inheritance: 'Héritabilité',
      rows: FR_INHERITANCE_ROWS,
      origin: 'Maternel',
    });
  },
};

export const Somatic: Story = {
  args: { somatic: true, sq: 30, aq: 2, transmission: 'autosomal_dominant', parental_origin: 'MOTHER' },
  play: async ({ canvasElement }) => {
    await expectUnchangedCard(canvasElement, {
      headings: ['Metrics', 'Inheritance'],
      inheritance: 'Inheritance',
      rows: EN_INHERITANCE_ROWS,
      origin: 'Maternal',
    });
  },
};

export const SomaticFrench: Story = {
  ...Somatic,
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    await expectUnchangedCard(canvasElement, {
      headings: ['Métriques', 'Héritabilité'],
      inheritance: 'Héritabilité',
      rows: FR_INHERITANCE_ROWS,
      origin: 'Maternel',
    });
  },
};
