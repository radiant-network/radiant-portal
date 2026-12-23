import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import type { CaseEntity } from '@/api/api';
import { Card, CardHeader } from '@/components/base/shadcn/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/base/shadcn/tabs';
import { CaseEntityTabs } from '@/components/cores/types/case-tabs';
import { useI18n } from '@/components/hooks/i18n';

import SequencingExperimentSelect from '../../components/sequencing-experiment-select';

import GeneCoverageCard from './gene-coverage/gene-coverage-card';
import { getOpenInSample, getQcSeqId, getQcSequencingExperiments } from './qc-sequencing-experiments';

const QC_VIEW_PARAM = 'qc_view';
const SEQ_ID_PARAM = 'seq_id';

enum QcView {
  Overview = 'overview',
  GeneCoverage = 'gene-coverage',
  Metrics = 'metrics',
}

const QC_VIEWS = [
  { value: QcView.Overview, labelKey: 'case_entity.qc.views.overview' },
  { value: QcView.GeneCoverage, labelKey: 'case_entity.qc.views.gene_coverage' },
  { value: QcView.Metrics, labelKey: 'case_entity.qc.views.metrics' },
];

function toQcView(value: string | null): QcView {
  return QC_VIEWS.find(view => view.value === value)?.value ?? QcView.Overview;
}

type QcTabProps = {
  caseEntity?: CaseEntity;
};

function QcTab({ caseEntity }: QcTabProps) {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const sequencingExperiments = useMemo(() => getQcSequencingExperiments(caseEntity), [caseEntity]);
  const view = toQcView(searchParams.get(QC_VIEW_PARAM));
  const seqId = getQcSeqId(sequencingExperiments, searchParams.get(SEQ_ID_PARAM));
  const selectedSeqExp = sequencingExperiments.find(seqExp => seqExp.seq_id === seqId);
  const openInSample = useMemo(
    () => (caseEntity && selectedSeqExp ? getOpenInSample(caseEntity, selectedSeqExp) : undefined),
    [caseEntity, selectedSeqExp],
  );
  const hasSampleSelect = view !== QcView.Overview;

  useEffect(() => {
    if (searchParams.get('tab') !== CaseEntityTabs.QC) {
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.set(QC_VIEW_PARAM, view);
    if (hasSampleSelect && seqId !== undefined) {
      next.set(SEQ_ID_PARAM, `${seqId}`);
    }

    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, view, seqId, hasSampleSelect]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next);
  };

  const sampleSelect = (
    <SequencingExperimentSelect
      sequencingExperiments={sequencingExperiments}
      value={seqId}
      onChange={value => setParam(SEQ_ID_PARAM, `${value}`)}
      labelBy="sample_id"
      size="sm"
      className="w-fit gap-2"
    />
  );

  return (
    <Tabs
      value={view}
      onValueChange={value => setParam(QC_VIEW_PARAM, value)}
      className="max-w-8xl mx-auto w-full gap-y-2 md:gap-3"
    >
      <TabsList aria-label={t('a11y.qc_tab.views')} className="mx-3 mt-3 md:m-0">
        {QC_VIEWS.map(({ value, labelKey }) => (
          <TabsTrigger key={value} value={value} data-cy={`qc-view-${value}`}>
            {t(labelKey)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={QcView.Overview} />
      <TabsContent value={QcView.GeneCoverage}>
        {openInSample && (
          <GeneCoverageCard key={openInSample.seqId} sample={openInSample} sampleSelect={sampleSelect} />
        )}
      </TabsContent>
      <TabsContent value={QcView.Metrics}>
        <Card className="border-0 rounded-none md:border md:rounded-xl">
          <CardHeader>{sampleSelect}</CardHeader>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

export default QcTab;
