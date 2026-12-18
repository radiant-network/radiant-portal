import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import PedigreeDiagram, {
  type PedigreeMember,
  type PedigreePregnancy,
  type Zygosity,
} from '@/components/base/pedigree/pedigree-diagram';
import { useI18n } from '@/components/hooks/i18n';

import { StoryLabel, StorySection, StoryShowcase } from '../story-section';

const proband: PedigreeMember = {
  key: 'proband',
  label: 'Proband',
  sublabel: 'DM189234',
  sex: 'male',
  isProband: true,
  isAffected: true,
};
const father: PedigreeMember = { key: 'father', label: 'Father', sublabel: 'DM189236', sex: 'male' };
const mother: PedigreeMember = { key: 'mother', label: 'Mother', sublabel: 'DM189235', sex: 'female' };
const sister: PedigreeMember = { key: 'sister', label: 'Sister', sublabel: 'DM189237', sex: 'female' };
const brother: PedigreeMember = { key: 'brother', label: 'Brother', sublabel: 'DM189238', sex: 'male' };

const LEGEND: PedigreeMember[] = [
  { key: 'male', label: 'Male', sex: 'male' },
  { key: 'male-affected', label: 'Male, affected', sex: 'male', isAffected: true },
  { key: 'female', label: 'Female', sex: 'female' },
  { key: 'female-affected', label: 'Female, affected', sex: 'female', isAffected: true },
  { key: 'unknown', label: 'Unknown sex', sex: 'unknown' },
  { key: 'unknown-affected', label: 'Unknown sex, affected', sex: 'unknown', isAffected: true },
  { key: 'carrier', label: 'Carrier', sex: 'female', isCarrier: true },
  { key: 'deceased', label: 'Deceased', sex: 'male', isDeceased: true },
  { key: 'not-sequenced', label: 'Not sequenced', sex: 'male', isSequenced: false },
  {
    key: 'affected-not-sequenced',
    label: 'Affected, not sequenced',
    sex: 'male',
    isAffected: true,
    isSequenced: false,
  },
  { key: 'proband', label: 'Proband', sex: 'male', isProband: true },
  { key: 'proband-affected', label: 'Proband, affected', sex: 'male', isProband: true, isAffected: true },
  { key: 'failed', label: 'Failed check', sex: 'female', status: 'error' },
  { key: 'pregnancy', label: 'Pregnancy', sex: 'unknown', pregnancy: { outcome: 'ongoing' } },
  {
    key: 'pregnancy-affected',
    label: 'Pregnancy, affected',
    sex: 'unknown',
    isAffected: true,
    pregnancy: { outcome: 'ongoing' },
  },
  {
    key: 'pregnancy-proband',
    label: 'Pregnancy, proband',
    sex: 'unknown',
    isProband: true,
    pregnancy: { outcome: 'ongoing' },
  },
  ...(['male', 'female'] as const).flatMap((sex): PedigreeMember[] => {
    const name = sex === 'male' ? 'Male pregnancy' : 'Female pregnancy';
    return [
      { key: `${sex}-pregnancy`, label: name, sex, pregnancy: { outcome: 'ongoing' } },
      {
        key: `${sex}-pregnancy-affected`,
        label: `${name}, affected`,
        sex,
        isAffected: true,
        pregnancy: { outcome: 'ongoing' },
      },
      {
        key: `${sex}-pregnancy-proband`,
        label: `${name}, proband`,
        sex,
        isProband: true,
        pregnancy: { outcome: 'ongoing' },
      },
    ];
  }),
  { key: 'miscarriage', label: 'Miscarriage', sex: 'unknown', pregnancy: { outcome: 'miscarriage' } },
  {
    key: 'miscarriage-affected',
    label: 'Miscarriage, affected',
    sex: 'unknown',
    isAffected: true,
    pregnancy: { outcome: 'miscarriage' },
  },
  { key: 'ectopic', label: 'Ectopic', sex: 'unknown', pregnancy: { outcome: 'ectopic' } },
  { key: 'termination', label: 'Termination', sex: 'unknown', pregnancy: { outcome: 'termination' } },
  {
    key: 'termination-affected',
    label: 'Termination, affected',
    sex: 'unknown',
    isAffected: true,
    pregnancy: { outcome: 'termination' },
  },
];

const ONGOING: PedigreePregnancy = { outcome: 'ongoing', gestationalWeeks: 20, date: '2026-11-01' };

const OUTCOMES: { title: string; pregnancy: PedigreePregnancy; isAffected: boolean }[] = [
  { title: 'Ongoing', pregnancy: ONGOING, isAffected: false },
  { title: 'Ongoing, affected', pregnancy: ONGOING, isAffected: true },
  { title: 'Miscarriage', pregnancy: { outcome: 'miscarriage' }, isAffected: false },
  { title: 'Miscarriage, affected', pregnancy: { outcome: 'miscarriage' }, isAffected: true },
  { title: 'Ectopic', pregnancy: { outcome: 'ectopic' }, isAffected: false },
  { title: 'Termination', pregnancy: { outcome: 'termination' }, isAffected: false },
  { title: 'Termination, affected', pregnancy: { outcome: 'termination' }, isAffected: true },
];

const ZYGOSITIES: { title: string; zygosity: Zygosity }[] = [
  { title: 'Dizygotic', zygosity: 'dizygotic' },
  { title: 'Monozygotic', zygosity: 'monozygotic' },
  { title: 'Unknown zygosity', zygosity: 'unknown' },
];

const FETUS_SAMPLES = ['DM189234', 'DM189239', 'DM189240'];

/**
 * Parents and fetuses labeled with the portal's copy, so the French story shows French labels.
 */
function usePregnancyFamily() {
  const { t } = useI18n();
  const pregnancyFather: PedigreeMember = { ...father, label: t('common.relationships.father') };
  const pregnancyMother: PedigreeMember = { ...mother, label: t('common.relationships.mother') };
  const fetuses = (count: number): PedigreeMember[] =>
    FETUS_SAMPLES.slice(0, count).map((sample, index) => {
      const numbered = t('case_entity.details.fetus_numbered', { index: index + 1 });
      if (index > 0) return { key: sample, label: numbered, sublabel: sample, sex: 'unknown', pregnancy: ONGOING };
      return {
        key: sample,
        label: t('common.relationships.proband'),
        sublabel: `${count > 1 ? numbered : t('common.relationships.fetus')} · ${sample}`,
        sex: 'unknown',
        isProband: true,
        pregnancy: ONGOING,
      };
    });

  return { father: pregnancyFather, mother: pregnancyMother, fetuses };
}

function PregnancyOutcomes() {
  const family = usePregnancyFamily();
  const [fetus] = family.fetuses(1);

  return (
    <div className="flex flex-wrap gap-8">
      {OUTCOMES.map(({ title, pregnancy, isAffected }) => (
        <div key={title} data-example={title} className="flex flex-col gap-2">
          <StoryLabel>{title}</StoryLabel>
          <PedigreeDiagram
            father={family.father}
            mother={family.mother}
            offspring={[{ ...fetus, isAffected, pregnancy }]}
          />
        </div>
      ))}
    </div>
  );
}

function MultiplePregnancies() {
  const family = usePregnancyFamily();

  return (
    <div className="flex flex-col gap-8">
      {ZYGOSITIES.map(({ title, zygosity }) => (
        <div key={zygosity} className="flex flex-wrap gap-8">
          {[2, 3].map(count => (
            <div key={count} data-example={`${title}, ${count}`} className="flex flex-col gap-2">
              <StoryLabel>{`${title}, ${count} fetuses`}</StoryLabel>
              <PedigreeDiagram
                father={family.father}
                mother={family.mother}
                offspring={family.fetuses(count)}
                multiplePregnancy={{ zygosity }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function FetusOnlySequenced() {
  const family = usePregnancyFamily();

  return (
    <PedigreeDiagram
      father={{ ...family.father, sublabel: 'Not sequenced', isSequenced: false }}
      mother={{ ...family.mother, sublabel: 'Not sequenced', isSequenced: false }}
      offspring={family.fetuses(1)}
    />
  );
}

function KnownSexPregnancies() {
  const family = usePregnancyFamily();
  const [fetus] = family.fetuses(1);
  const twins = family.fetuses(2).map((twin): PedigreeMember => ({ ...twin, sex: 'female' }));

  return (
    <div className="flex flex-wrap gap-8">
      <div data-example="Male fetus" className="flex flex-col gap-2">
        <StoryLabel>Male, affected</StoryLabel>
        <PedigreeDiagram
          father={family.father}
          mother={family.mother}
          offspring={[{ ...fetus, sex: 'male', isAffected: true }]}
        />
      </div>
      <div data-example="Female twins" className="flex flex-col gap-2">
        <StoryLabel>Female, monozygotic</StoryLabel>
        <PedigreeDiagram
          father={family.father}
          mother={family.mother}
          offspring={twins}
          multiplePregnancy={{ zygosity: 'monozygotic' }}
        />
      </div>
    </div>
  );
}

function SiblingAndPregnancy() {
  const { t } = useI18n();
  const family = usePregnancyFamily();

  return (
    <div data-example="Sibling and pregnancy">
      <PedigreeDiagram
        father={family.father}
        mother={family.mother}
        offspring={[{ ...sister, label: t('common.relationships.sister') }, ...family.fetuses(1)]}
      />
    </div>
  );
}

// The default 720 px viewport cuts the capture of these long stories
const TALL_SCREENSHOT = { screenshot: { viewports: { tall: [1280, 2900] } } };

const exampleOf = (canvasElement: HTMLElement, title: string) =>
  canvasElement.querySelector<HTMLElement>(`[data-example="${title}"]`)!;

// The last line of a single-child diagram goes down to the child
const lastLineEndOf = (example: HTMLElement) => Array.from(example.querySelectorAll('line')).at(-1)?.getAttribute('y2');

/** What screen readers read for each member, father and mother first */
const descriptionsOf = (example: HTMLElement) =>
  Array.from(example.querySelectorAll('li')).map(member => member.textContent);

const FAILED_CHECK_CLASS = 'fill-destructive';

const meta = {
  title: 'Components/Pedigree Diagram',
  component: PedigreeDiagram,
  args: {
    father,
    mother,
    offspring: [proband],
  },
} satisfies Meta<typeof PedigreeDiagram>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  tags: ['vitest'],
  parameters: TALL_SCREENSHOT,
  render: args => (
    <StoryShowcase>
      <StorySection title="Diagram" description="Editable in the controls.">
        <PedigreeDiagram {...args} />
      </StorySection>

      <StorySection title="Legend" description="Each symbol of the diagram, drawn alone.">
        <div data-example="Legend" className="flex flex-wrap gap-8">
          {LEGEND.map(member => (
            <PedigreeDiagram key={member.key} offspring={[member]} />
          ))}
        </div>
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const legend = exampleOf(canvasElement, 'Legend');

    await expect(legend.querySelectorAll('svg[aria-hidden]')).toHaveLength(LEGEND.length);
    await expect(descriptionsOf(legend)).toHaveLength(LEGEND.length);
    await expect(within(legend).getByText('Failed check', { selector: 'text' })).toHaveClass(FAILED_CHECK_CLASS);
    await expect(within(legend).getByText('Carrier', { selector: 'text' })).not.toHaveClass(FAILED_CHECK_CLASS);
  },
};

async function expectAllVariants(
  canvasElement: HTMLElement,
  terms: {
    male: string;
    female: string;
    notAffected: string;
    affected: string;
    failed: string;
    gq: (value: string, level: 'high' | 'moderate' | 'low') => string;
    /** Added when the label does not already name the proband (the labels of this story are in English) */
    proband?: string;
  },
) {
  const { male, female, notAffected, affected, failed, gq, proband: probandTerm } = terms;

  // A sublabel already says "Not sequenced": the description does not repeat it
  await expect(descriptionsOf(exampleOf(canvasElement, 'Mother and sibling'))[0]).toBe(
    `Father, Not sequenced, ${male}, ${notAffected}`,
  );

  const identityFailure = exampleOf(canvasElement, 'Identity check failure');
  await expect(descriptionsOf(identityFailure)[0]).toBe(`Father, DM189236, ${male}, ${notAffected}, ${failed}`);
  await expect(within(identityFailure).getByText('Father', { selector: 'text' })).toHaveClass(FAILED_CHECK_CLASS);

  await expect(descriptionsOf(exampleOf(canvasElement, 'Three children'))).toHaveLength(5);

  // A member not sequenced shows no GQ, even with a value
  await expect(descriptionsOf(exampleOf(canvasElement, 'With GQ'))).toEqual([
    `Father, DM189236, ${gq('GQ 35', 'moderate')}, ${male}, ${notAffected}`,
    `Mother, Not sequenced, ${female}, ${notAffected}`,
    [`Proband, DM189234, ${gq('GQ 99', 'high')}`, male, probandTerm, affected].filter(Boolean).join(', '),
    `Sister, DM189237, ${gq('GQ 12', 'low')}, ${female}, ${notAffected}`,
  ]);
}

export const AllVariants: Story = {
  tags: ['vitest'],
  parameters: TALL_SCREENSHOT,
  render: () => (
    <StoryShowcase direction="row">
      <StorySection title="Trio">
        <PedigreeDiagram father={father} mother={mother} offspring={[proband]} />
      </StorySection>

      <StorySection title="Family of four">
        <PedigreeDiagram father={father} mother={mother} offspring={[proband, sister]} />
      </StorySection>

      <StorySection title="Mother and sibling" description="The father is drawn but not sequenced.">
        <div data-example="Mother and sibling">
          <PedigreeDiagram
            father={{ ...father, sublabel: 'Not sequenced', isSequenced: false }}
            mother={mother}
            offspring={[proband, sister]}
          />
        </div>
      </StorySection>

      <StorySection title="Identity check failure" description="The father fails an identity check.">
        <div data-example="Identity check failure">
          <PedigreeDiagram father={{ ...father, status: 'error' }} mother={mother} offspring={[proband, sister]} />
        </div>
      </StorySection>

      <StorySection title="Fetus" description="The proband is an ongoing pregnancy: unknown sex.">
        <PedigreeDiagram
          father={father}
          mother={mother}
          offspring={[
            { ...proband, label: 'Proband', sublabel: 'Fetus · DM189234', sex: 'unknown', pregnancy: ONGOING },
          ]}
        />
      </StorySection>

      <StorySection title="Three children">
        <div data-example="Three children">
          <PedigreeDiagram father={father} mother={mother} offspring={[proband, sister, brother]} />
        </div>
      </StorySection>

      <StorySection title="With GQ" description="High, moderate and low GQ; a member not sequenced shows none.">
        <div data-example="With GQ">
          <PedigreeDiagram
            father={{ ...father, genotypeQuality: 35 }}
            mother={{ ...mother, sublabel: 'Not sequenced', isSequenced: false, genotypeQuality: 99 }}
            offspring={[
              { ...proband, genotypeQuality: 99 },
              { ...sister, genotypeQuality: 12 },
            ]}
          />
        </div>
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    await expectAllVariants(canvasElement, {
      male: 'male',
      female: 'female',
      notAffected: 'not affected',
      affected: 'affected',
      failed: 'failed check',
      gq: (value, level) => `${value} (Genotype Quality: ${level})`,
    });
  },
};

export const AllVariantsFrench: Story = {
  ...AllVariants,
  tags: ['vitest'],
  globals: { locale: 'fr' },
  play: async ({ canvasElement }) => {
    const levels: Record<string, string> = { high: 'élevée', moderate: 'modérée', low: 'faible' };
    await expectAllVariants(canvasElement, {
      male: 'homme',
      female: 'femme',
      notAffected: 'non atteint',
      affected: 'atteint',
      failed: 'vérification en échec',
      proband: 'cas index',
      gq: (value, level) => `${value.replace('GQ', 'QG')} (Qualité du génotype : ${levels[level]})`,
    });
  },
};

export const VariantZygosity: Story = {
  tags: ['vitest'],
  parameters: TALL_SCREENSHOT,
  render: () => (
    <StoryShowcase>
      <div className="grid gap-8 md:grid-cols-2">
        <StorySection title="Zygosity and GQ" description="A badge under each symbol.">
          <div data-example="Trio">
            <PedigreeDiagram
              father={{ ...father, zygosity: 'WT', genotypeQuality: 92 }}
              mother={{ ...mother, zygosity: 'WT', genotypeQuality: 15 }}
              offspring={[{ ...proband, zygosity: 'HET', genotypeQuality: 99 }]}
            />
          </div>
        </StorySection>

        <StorySection title="Not sequenced" description="A member not sequenced shows its badge too.">
          <div data-example="Not sequenced">
            <PedigreeDiagram
              father={{ ...father, sublabel: 'Not sequenced', isSequenced: false, zygosity: 'UNK' }}
              mother={{ ...mother, zygosity: 'HOM' }}
              offspring={[
                { ...proband, zygosity: 'HEM' },
                { ...sister, zygosity: 'HET' },
                { ...brother, zygosity: 'WT' },
              ]}
            />
          </div>
        </StorySection>

        <StorySection title="Children only" description="The parents' row keeps its usual height.">
          <div data-example="Children only">
            <PedigreeDiagram
              father={father}
              mother={mother}
              offspring={[
                { ...proband, zygosity: 'HET' },
                { ...sister, zygosity: 'WT' },
              ]}
            />
          </div>
        </StorySection>

        <StorySection
          title="Multiple pregnancy"
          description="The mother has no badge: her labels stay under her symbol."
        >
          <div data-example="Multiple pregnancy">
            <PedigreeDiagram
              father={{ ...father, zygosity: 'HET' }}
              mother={mother}
              offspring={[
                { ...proband, sex: 'unknown', pregnancy: ONGOING, zygosity: 'HET' },
                { ...sister, sex: 'unknown', pregnancy: ONGOING, zygosity: 'HET' },
              ]}
              multiplePregnancy={{ zygosity: 'monozygotic' }}
            />
          </div>
        </StorySection>
      </div>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const badgesOf = (title: string) =>
      Array.from(exampleOf(canvasElement, title).querySelectorAll('[data-slot="pedigree-zygosity"]')).map(
        badge => badge.textContent,
      );

    await expect(badgesOf('Trio')).toEqual(['WT', 'WT', 'HET']);
    await expect(within(exampleOf(canvasElement, 'Trio')).getByText(/DM189234, zygosity HET/)).toBeInTheDocument();
    await expect(badgesOf('Not sequenced')).toEqual(['UNK', 'HOM', 'HEM', 'HET', 'WT']);
    await expect(badgesOf('Multiple pregnancy')).toEqual(['HET', 'HET', 'HET']);

    // The parents' badges push the children down by 26 px: the line stops at the square (15 px) below 158
    await expect(lastLineEndOf(exampleOf(canvasElement, 'Trio'))).toBe('143');
    const sibship = exampleOf(canvasElement, 'Not sequenced').querySelectorAll('line')[2];
    await expect(sibship.getAttribute('y1')).toBe('122');

    // Without parent badges, the children stay at their usual place
    const childrenOnlyLines = exampleOf(canvasElement, 'Children only').querySelectorAll('line');
    await expect(childrenOnlyLines[2].getAttribute('y1')).toBe('96');
  },
};

export const Pregnancy: Story = {
  tags: ['vitest'],
  parameters: TALL_SCREENSHOT,
  render: () => (
    <StoryShowcase>
      <StorySection
        title="Pregnancy"
        description="The fetus is the proband. Only an ongoing pregnancy has the proband arrow."
      >
        <PregnancyOutcomes />
      </StorySection>

      <StorySection
        title="Multiple pregnancy"
        description="The fetus lines leave from one point. A bar joins monozygotic fetuses, a ? marks an unknown zygosity."
      >
        <MultiplePregnancies />
      </StorySection>

      <StorySection title="Known sex" description="An ongoing pregnancy of known sex is a square or a circle with a P.">
        <KnownSexPregnancies />
      </StorySection>

      <StorySection title="Fetus only sequenced" description="Both parents are drawn, not sequenced.">
        <FetusOnlySequenced />
      </StorySection>

      <StorySection
        title="Born sibling and ongoing pregnancy"
        description="A sibship line: the born child as usual, the fetus as the proband."
      >
        <SiblingAndPregnancy />
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const ongoing = exampleOf(canvasElement, 'Ongoing');
    const miscarriage = exampleOf(canvasElement, 'Miscarriage');
    const termination = exampleOf(canvasElement, 'Termination');

    // Third line: gestational age when ongoing, ECT when ectopic, nothing after a miscarriage or a termination
    await expect(within(ongoing).getByText('20 SA on 2026-11-01')).toBeInTheDocument();
    await expect(within(exampleOf(canvasElement, 'Ectopic')).getByText('ECT')).toBeInTheDocument();
    await expect(miscarriage).not.toHaveTextContent('SA on');
    await expect(termination).not.toHaveTextContent('SA on');

    // Lines stop at the edge of the diamond (18 px) and of the triangle (12 px), below a center at 132
    await expect(lastLineEndOf(ongoing)).toBe('114');
    await expect(lastLineEndOf(miscarriage)).toBe('120');
    await expect(lastLineEndOf(termination)).toBe('120');

    await expect(within(ongoing).getByText(/20 SA on 2026-11-01, pregnancy/)).toBeInTheDocument();

    // A bar for each monozygotic pregnancy, a ? between each pair of fetuses of unknown zygosity
    await expect(canvasElement.querySelectorAll('[data-slot="pedigree-monozygotic-bar"]')).toHaveLength(3);
    await expect(canvasElement.querySelectorAll('[data-slot="pedigree-unknown-zygosity"]')).toHaveLength(3);
    await expect(exampleOf(canvasElement, 'Dizygotic, 3')).toHaveTextContent('Fetus 3');

    // A fetus of known sex is a square: its line stops at 15 px
    const maleFetus = exampleOf(canvasElement, 'Male fetus');
    await expect(lastLineEndOf(maleFetus)).toBe('117');
    await expect(within(maleFetus).getByText(/pregnancy, male/)).toBeInTheDocument();

    // In a sibship, each child's line stops at its own shape: the circle (15 px), then the diamond (18 px)
    const siblingLines = Array.from(exampleOf(canvasElement, 'Sibling and pregnancy').querySelectorAll('line'));
    await expect(siblingLines.slice(-2).map(line => line.getAttribute('y2'))).toEqual(['117', '114']);
  },
};

export const PregnancyFrench: Story = {
  tags: ['vitest'],
  globals: { locale: 'fr' },
  parameters: TALL_SCREENSHOT,
  render: () => (
    <StoryShowcase>
      <StorySection title="Pregnancy">
        <PregnancyOutcomes />
      </StorySection>
      <StorySection title="Multiple pregnancy">
        <MultiplePregnancies />
      </StorySection>
    </StoryShowcase>
  ),
  play: async ({ canvasElement }) => {
    const ongoing = exampleOf(canvasElement, 'Ongoing');

    await expect(within(ongoing).getByText('20 SA le 2026-11-01')).toBeInTheDocument();
    await expect(within(ongoing).getByText('Fœtus · DM189234')).toBeInTheDocument();
    await expect(within(exampleOf(canvasElement, 'Ectopic')).getByText('ECT')).toBeInTheDocument();
    await expect(within(exampleOf(canvasElement, 'Monozygotic, 2')).getByText('Fœtus 2')).toBeInTheDocument();
  },
};
