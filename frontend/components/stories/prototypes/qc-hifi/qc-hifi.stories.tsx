import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DotIcon } from 'lucide-react';

import AffectedStatusBadge from '@/components/base/badges/affected-status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/base/shadcn/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { useI18n } from '@/components/hooks/i18n';

import { type MockSample, SAMPLES } from './qc-gene-coverage-mock';
import { useQcCopy } from './qc-hifi-copy';
import GeneCoverageView, { type GeneCoverageState } from './qc-hifi-gene-coverage';
import { getSampleValues } from './qc-hifi-metric-rules';
import MetricsView from './qc-hifi-metrics';
import OverviewView, { IDENTITY_CARD_ID, IdentityAlert, useNames } from './qc-hifi-overview';
import {
  DEFAULT_SCENARIO,
  FAMILY_MEMBERS,
  type FamilyId,
  IDENTITY_CASES,
  type IdentityCase,
  MEMBER_IDS,
  type MemberKey,
  type OverviewScenario,
} from './qc-overview-mock';

function SampleValue({ sample, role }: { sample: MockSample; role: string }) {
  return (
    <span className="inline-flex gap-1">
      <span className="font-bold">{role}</span>
      <span>{`(${sample.id})`}</span>
    </span>
  );
}

// TODO: stand-in for the Variants sample select, which is not a standalone component yet
type SampleSelectProps = {
  sample: MockSample;
  options: MockSample[];
  scenario: OverviewScenario;
  onValueChange: (value: string) => void;
};

function SampleSelect({ sample, options, scenario, onValueChange }: SampleSelectProps) {
  const { t } = useI18n();
  const { c } = useQcCopy();
  // Same names as the Overview, e.g. "Proband · Fetus"
  const { role } = useNames(scenario);
  return (
    <Select value={sample.id} onValueChange={onValueChange}>
      <SelectTrigger className="w-auto gap-2" size="xs" aria-label={c('sample.label')}>
        <SelectValue>
          <SampleValue sample={sample} role={role(sample.relationship as MemberKey)} />
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map(option => (
          <SelectItem key={option.id} value={option.id}>
            <div>
              <SampleValue sample={option} role={role(option.relationship as MemberKey)} />
              <div className="flex items-center text-xs text-muted-foreground">
                {`${t('case_entity.variants.filters.sequencing_id')} ${option.seqId}`}
                {option.affected && (
                  <>
                    <DotIcon />
                    <AffectedStatusBadge status={option.affected} />
                  </>
                )}
              </div>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const NO_STATUSES: string[] = [];

const OVERVIEW_SECTION = 'overview';
const GENE_COVERAGE_SECTION = 'gene-coverage';
const METRIC_DETAILS_SECTION = 'metric-details';

const QC_SECTIONS = [
  { value: OVERVIEW_SECTION, label: 'sections.overview' },
  { value: GENE_COVERAGE_SECTION, label: 'sections.gene_coverage' },
  { value: METRIC_DETAILS_SECTION, label: 'sections.metric_details' },
] as const;

const DEFAULT_QC_SECTION = OVERVIEW_SECTION;

const SEQ_ID_PARAM = 'seq_id';

// Kept in the URL like the Variants tab, so the sample survives a tab switch and a reload.
function getInitialSampleId() {
  const seqId = Number(new URLSearchParams(window.location.search).get(SEQ_ID_PARAM));
  return (SAMPLES.find(sample => sample.seqId === seqId) ?? SAMPLES[0]).id;
}

function writeSeqIdParam(sample: MockSample) {
  const url = new URL(window.location.href);
  url.searchParams.set(SEQ_ID_PARAM, String(sample.seqId));
  window.history.replaceState(null, '', url);
}

type QcPrototypeProps = {
  initialSection?: string;
  geneCoverageState?: GeneCoverageState;
  /** Overview scenario, as the low-fi prototype's controls */
  family?: FamilyId;
  identity?: IdentityCase;
  fetal?: boolean;
  fetalSexReported?: boolean;
};

function QcPrototype({
  initialSection = DEFAULT_QC_SECTION,
  geneCoverageState,
  family = DEFAULT_SCENARIO.family,
  identity = DEFAULT_SCENARIO.identity,
  fetal = DEFAULT_SCENARIO.fetal,
  fetalSexReported = DEFAULT_SCENARIO.fetalSexReported,
}: QcPrototypeProps) {
  const { c } = useQcCopy();
  const [section, setSection] = useState(initialSection);
  const [sampleId, setSampleId] = useState(getInitialSampleId);
  const [initialStatuses, setInitialStatuses] = useState<string[]>(NO_STATUSES);
  const [identityFocus, setIdentityFocus] = useState(0);

  const scenario = useMemo(
    () => ({ family, identity, fetal, fetalSexReported }),
    [family, identity, fetal, fetalSexReported],
  );
  // Only the family's members with a gene coverage and Metrics mock (the sister has none)
  const memberIds = FAMILY_MEMBERS[family].map(key => MEMBER_IDS[key]);
  const options = SAMPLES.filter(option => memberIds.includes(option.id));
  const sample = options.find(({ id }) => id === sampleId) ?? options[0];

  useEffect(() => {
    if (!identityFocus) return;
    const card = document.getElementById(IDENTITY_CARD_ID);
    card?.scrollIntoView({ block: 'start' });
    card?.focus({ preventScroll: true });
  }, [identityFocus]);

  const seeIdentityChecks = () => {
    setSection(OVERVIEW_SECTION);
    setIdentityFocus(count => count + 1);
  };

  const selectSample = (value: string) => {
    const next = SAMPLES.find(({ id }) => id === value) ?? SAMPLES[0];
    setSampleId(next.id);
    writeSeqIdParam(next);
  };

  const handleSectionChange = (value: string) => {
    setInitialStatuses(NO_STATUSES);
    setSection(value);
  };

  const openGeneCoverage = (id: string, statuses: string[]) => {
    setInitialStatuses(statuses);
    selectSample(id);
    setSection(GENE_COVERAGE_SECTION);
  };

  const openMetrics = (id: string) => {
    selectSample(id);
    setSection(METRIC_DETAILS_SECTION);
  };

  const sampleSelect = (
    <SampleSelect sample={sample} options={options} scenario={scenario} onValueChange={selectSample} />
  );

  return (
    <div className="bg-muted min-h-screen flex flex-col gap-3 p-3">
      <Tabs value={section} onValueChange={handleSectionChange}>
        <TabsList aria-label={c('sections.label')}>
          {QC_SECTIONS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {c(label)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <IdentityAlert scenario={scenario} onOverview={section === OVERVIEW_SECTION} onSeeChecks={seeIdentityChecks} />
      {section === OVERVIEW_SECTION && (
        <OverviewView
          scenario={scenario}
          identityRequest={identityFocus}
          onOpenMetrics={openMetrics}
          onOpenGeneCoverage={openGeneCoverage}
        />
      )}
      {section === GENE_COVERAGE_SECTION && (
        <GeneCoverageView
          sample={sample}
          sampleSelect={sampleSelect}
          initialStatuses={initialStatuses}
          state={geneCoverageState}
        />
      )}
      {section === METRIC_DETAILS_SECTION && (
        <MetricsView
          sample={sample}
          values={getSampleValues(scenario, sample.relationship as MemberKey)}
          sampleSelect={sampleSelect}
        />
      )}
    </div>
  );
}

const meta = {
  title: 'Prototypes/QC Hi-fi',
  component: QcPrototype,
  parameters: { layout: 'fullscreen' },
  argTypes: {
    family: { control: 'select', options: Object.keys(FAMILY_MEMBERS) },
    identity: { control: 'select', options: IDENTITY_CASES },
    fetal: { control: 'boolean' },
    fetalSexReported: { control: 'boolean', if: { arg: 'fetal' } },
    initialSection: { control: false },
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <Story />
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof QcPrototype>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Overview: Story = { args: { initialSection: OVERVIEW_SECTION } };

export const OverviewIdentityFail: Story = { args: { initialSection: OVERVIEW_SECTION, identity: 'one_sample' } };

export const OverviewProbandSwapped: Story = {
  args: { initialSection: OVERVIEW_SECTION, identity: 'proband_swapped' },
};

export const OverviewParentsRelated: Story = {
  args: { initialSection: OVERVIEW_SECTION, identity: 'parents_related' },
};

export const OverviewSolo: Story = { args: { initialSection: OVERVIEW_SECTION, family: 'solo' } };

export const OverviewPrenatal: Story = {
  args: { initialSection: OVERVIEW_SECTION, family: 'solo', identity: 'one_sample', fetal: true },
};

export const GeneCoverage: Story = { args: { initialSection: GENE_COVERAGE_SECTION } };

export const GeneCoverageLoading: Story = {
  args: { initialSection: GENE_COVERAGE_SECTION, geneCoverageState: 'loading' },
};

export const GeneCoverageNoCoverage: Story = {
  args: { initialSection: GENE_COVERAGE_SECTION, geneCoverageState: 'no_coverage' },
};

export const Metrics: Story = { args: { initialSection: METRIC_DETAILS_SECTION } };
