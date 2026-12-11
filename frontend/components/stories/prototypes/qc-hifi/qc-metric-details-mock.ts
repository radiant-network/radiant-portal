export type MetricGroup = {
  id: string;
  title: string;
  source: string;
  metrics: { label: string; value: string }[];
};

export const METRIC_GROUPS: MetricGroup[] = [
  {
    id: 'alignment',
    title: 'Alignment and Reads',
    source: 'DRAGEN',
    metrics: [
      { label: 'Total reads', value: '247.5M' },
      { label: 'Mapped reads', value: '245.3M' },
      { label: 'Unique reads (excluding duplicates)', value: '188.8M' },
      { label: 'Properly paired reads', value: '243.7M' },
      { label: 'Estimated contamination', value: '0.4%' },
      { label: 'Read length', value: '101' },
      { label: 'Insert size (median)', value: '134' },
      { label: 'Reads with MAPQ ≥ 40', value: '225.4M' },
      { label: 'Duplicate reads', value: '24.3%' },
    ],
  },
  {
    id: 'coverage',
    title: 'Coverage and Uniformity',
    source: 'DRAGEN · QC region',
    metrics: [
      { label: 'Mean coverage', value: '162x' },
      { label: 'Median autosomal coverage', value: '163x' },
      { label: 'Mean / median ratio', value: '0.99' },
      { label: 'Region ≥ 15x', value: '98.9%' },
      { label: 'Region ≥ 20x', value: '98.7%' },
      { label: 'Region ≥ 50x', value: '97.6%' },
      { label: 'Region ≥ 100x', value: '88.2%' },
      { label: 'Uniformity (> 0.2 × mean)', value: '97.6%' },
      { label: 'Uniformity (> 0.4 × mean)', value: '95.2%' },
    ],
  },
  {
    id: 'capture',
    title: 'Capture Enrichment',
    source: 'Picard',
    metrics: [
      { label: 'Mean target coverage', value: '179.8x' },
      { label: 'Median target coverage', value: '175x' },
      { label: 'Fold-80 penalty', value: '1.45' },
      { label: 'Enrichment factor', value: '48.0' },
      { label: 'Selected bases', value: '82.5%' },
      { label: 'Off-bait bases', value: '17.5%' },
      { label: 'Zero-coverage targets', value: '0.67%' },
      { label: 'AT dropout', value: '3.17' },
      { label: 'GC dropout', value: '0.00' },
    ],
  },
  {
    id: 'sex',
    title: 'Sex and Ploidy',
    source: 'DRAGEN',
    metrics: [
      { label: 'Reported sex', value: 'Male' },
      { label: 'Estimated ploidy', value: 'XY' },
      { label: 'X / autosomes ratio', value: '0.66' },
      { label: 'Y / autosomes ratio', value: '0.49' },
    ],
  },
  {
    id: 'variants',
    title: 'Variants',
    source: 'DRAGEN · gVCF',
    metrics: [
      { label: 'Total', value: '492,828' },
      { label: 'SNV', value: '408,419' },
      { label: 'Insertions', value: '39,326' },
      { label: 'Deletions', value: '43,006' },
      { label: 'Ti/Tv ratio', value: '2.32' },
      { label: 'Het/Hom ratio', value: '0.90' },
      { label: 'Interpretable QC region', value: '98.8%' },
    ],
  },
  {
    id: 'cnv',
    title: 'CNV',
    source: 'DRAGEN',
    metrics: [
      { label: 'CNVs passing filters', value: '212' },
      { label: 'Amplifications (passing / total)', value: '88 / 106' },
      { label: 'Deletions (passing / total)', value: '124 / 157' },
      { label: 'Segments', value: '10,798' },
      { label: 'Coverage MAD', value: '0.0762' },
    ],
  },
  {
    id: 'run',
    title: 'Sequencing Run',
    source: 'LIMS',
    metrics: [
      { label: 'Run', value: '20260629_LH00336_0448_B23LFFTLT3' },
      { label: 'Flowcell', value: 'B23LFFTLT3' },
      { label: 'Sequencer', value: 'LH00336' },
      { label: 'Sequencing date', value: '2026-06-29' },
      { label: 'Capture kit', value: 'Roche HyperExomeV2' },
    ],
  },
];
