import { DEPTHS, type GeneCoverage } from './qc-gene-coverage-rules';

const GENE_NAMES = [
  'MT-ND6',
  'ZBED1',
  'FAM25C',
  'GPAT2',
  'SSU72P7',
  'PRAMEF7',
  'CCZ1B',
  'GOLGA8Q',
  'ACKR4',
  'ZNF714',
  'BRCA1',
  'BRCA2',
  'TP53',
  'CFTR',
  'DMD',
  'SCN1A',
  'MECP2',
  'FBN1',
  'COL1A1',
  'COL1A2',
  'MYH7',
  'MYBPC3',
  'KCNQ1',
  'KCNH2',
  'LMNA',
  'PKD1',
  'PKD2',
  'SMN1',
  'SMN2',
  'CYP21A2',
  'GBA1',
  'HBB',
  'HBA1',
  'PAH',
  'FMR1',
  'NF1',
  'TSC1',
  'TSC2',
  'RYR1',
  'TTN',
  'NEB',
  'USH2A',
  'ABCA4',
  'RPGR',
  'CHD7',
  'ARID1B',
  'KMT2D',
  'ANKRD11',
  'SYNGAP1',
  'STXBP1',
  'SHOX',
  'SHOX',
  'ENSG00000288723',
];

// Deterministic pseudo-random generator, so the story is stable between reloads.
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

type Profile = { meanMin: number; meanRange: number; startMin: number; startRange: number; decay: number };

// One profile per gene in turn: well covered, borderline, poorly covered, unmappable.
const PROFILES: Profile[] = [
  { meanMin: 80, meanRange: 170, startMin: 101, startRange: 4, decay: 0.0006 },
  { meanMin: 80, meanRange: 170, startMin: 101, startRange: 4, decay: 0.0006 },
  { meanMin: 80, meanRange: 170, startMin: 101, startRange: 4, decay: 0.0006 },
  { meanMin: 30, meanRange: 220, startMin: 97, startRange: 3, decay: 0.003 },
  { meanMin: 90, meanRange: 60, startMin: 100, startRange: 1, decay: 0.001 },
  { meanMin: 30, meanRange: 220, startMin: 50, startRange: 40, decay: 0.012 },
  { meanMin: 0, meanRange: 4, startMin: 0, startRange: 8, decay: 0.012 },
];

function buildGenes(seed: number, profileOffset: number): GeneCoverage[] {
  const random = createRandom(seed);
  const seen = new Set<string>();
  return GENE_NAMES.map((gene, index) => {
    const profile = PROFILES[(index + profileOffset) % PROFILES.length];
    const size = Math.round(250 + random() * 9000);
    const mean = round1(profile.meanMin + random() * profile.meanRange);
    const start = profile.startMin + random() * profile.startRange;
    const pct = DEPTHS.map(depth =>
      round1(Math.max(0, Math.min(100, start * Math.exp(-profile.decay * depth * (150 / Math.max(mean, 1)))))),
    );
    const parChromosome = seen.has(gene) ? 'Y' : 'X';
    const chromosome = gene === 'SHOX' ? parChromosome : String(1 + Math.floor(random() * 22));
    seen.add(gene);
    return { gene, chromosome, size, mean, pct };
  });
}

export type MockSample = {
  id: string;
  label: string;
  relationship: string;
  seqId: number;
  affected?: 'affected' | 'non_affected';
  genes: GeneCoverage[];
};

export const SAMPLES: MockSample[] = [
  {
    id: 'DM189234',
    label: 'Proband (DM189234)',
    relationship: 'proband',
    seqId: 1021,
    affected: 'affected',
    genes: buildGenes(42, 0),
  },
  {
    id: 'DM189235',
    label: 'Mother (DM189235)',
    relationship: 'mother',
    seqId: 1022,
    affected: 'non_affected',
    genes: buildGenes(7, 2),
  },
  {
    id: 'DM189236',
    label: 'Father (DM189236)',
    relationship: 'father',
    seqId: 1023,
    affected: 'non_affected',
    genes: buildGenes(13, 4),
  },
];

export type MockPanel = { id: string; name: string; genes: string[] };

// Some panel genes are not in the samples, to show N (in the sample) / M (in the panel).
export const PANELS: MockPanel[] = [
  {
    id: 'hereditary-cancer',
    name: 'Hereditary cancer',
    genes: ['BRCA1', 'BRCA2', 'TP53', 'NF1', 'TSC1', 'TSC2', 'PALB2', 'CHEK2'],
  },
  { id: 'cardiomyopathy', name: 'Cardiomyopathy', genes: ['MYH7', 'MYBPC3', 'LMNA', 'TTN', 'KCNQ1', 'KCNH2', 'SCN5A'] },
  { id: 'epilepsy', name: 'Epilepsy', genes: ['SCN1A', 'STXBP1', 'SYNGAP1', 'ARID1B', 'KCNQ2', 'CDKL5'] },
  { id: 'hearing-loss', name: 'Hearing loss', genes: ['GJB2', 'OTOF', 'MYO7A'] },
];

// Stands for the gene search API: tells a real gene missing from the analysis from an unknown symbol.
export const KNOWN_GENES = new Set([
  ...GENE_NAMES,
  ...PANELS.flatMap(panel => panel.genes),
  'ATM',
  'CFTR',
  'DMD',
  'FBN1',
  'MLH1',
  'MSH2',
]);
