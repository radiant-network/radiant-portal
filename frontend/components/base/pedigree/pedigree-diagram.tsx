import type { ComponentType } from 'react';
import type { TFunction } from 'i18next';

import PedigreeFemaleAffectedIcon from '@/components/base/icons/pedigree-female-affected-icon';
import PedigreeFemaleAffectedNotSequencedIcon from '@/components/base/icons/pedigree-female-affected-not-sequenced-icon';
import PedigreeFemaleCarrierIcon from '@/components/base/icons/pedigree-female-carrier-icon';
import PedigreeFemaleDeceasedIcon from '@/components/base/icons/pedigree-female-deceased-icon';
import PedigreeFemaleNotAffectedIcon from '@/components/base/icons/pedigree-female-not-affected-icon';
import PedigreeFemaleNotSequencedIcon from '@/components/base/icons/pedigree-female-not-sequenced-icon';
import PedigreeFemaleProbandAffectedIcon from '@/components/base/icons/pedigree-female-proband-affected-icon';
import PedigreeFemaleProbandIcon from '@/components/base/icons/pedigree-female-proband-icon';
import PedigreeMaleAffectedIcon from '@/components/base/icons/pedigree-male-affected-icon';
import PedigreeMaleAffectedNotSequencedIcon from '@/components/base/icons/pedigree-male-affected-not-sequenced-icon';
import PedigreeMaleCarrierIcon from '@/components/base/icons/pedigree-male-carrier-icon';
import PedigreeMaleDeceasedIcon from '@/components/base/icons/pedigree-male-deceased-icon';
import PedigreeMaleNotAffectedIcon from '@/components/base/icons/pedigree-male-not-affected-icon';
import PedigreeMaleNotSequencedIcon from '@/components/base/icons/pedigree-male-not-sequenced-icon';
import PedigreeMaleProbandAffectedIcon from '@/components/base/icons/pedigree-male-proband-affected-icon';
import PedigreeMaleProbandIcon from '@/components/base/icons/pedigree-male-proband-icon';
import PedigreeMiscarriageAffectedIcon from '@/components/base/icons/pedigree-miscarriage-affected-icon';
import PedigreeMiscarriageIcon from '@/components/base/icons/pedigree-miscarriage-icon';
import PedigreePregnancyAffectedIcon from '@/components/base/icons/pedigree-pregnancy-affected-icon';
import PedigreePregnancyFemaleAffectedIcon from '@/components/base/icons/pedigree-pregnancy-female-affected-icon';
import PedigreePregnancyFemaleIcon from '@/components/base/icons/pedigree-pregnancy-female-icon';
import PedigreePregnancyFemaleProbandAffectedIcon from '@/components/base/icons/pedigree-pregnancy-female-proband-affected-icon';
import PedigreePregnancyFemaleProbandIcon from '@/components/base/icons/pedigree-pregnancy-female-proband-icon';
import PedigreePregnancyIcon from '@/components/base/icons/pedigree-pregnancy-icon';
import PedigreePregnancyMaleAffectedIcon from '@/components/base/icons/pedigree-pregnancy-male-affected-icon';
import PedigreePregnancyMaleIcon from '@/components/base/icons/pedigree-pregnancy-male-icon';
import PedigreePregnancyMaleProbandAffectedIcon from '@/components/base/icons/pedigree-pregnancy-male-proband-affected-icon';
import PedigreePregnancyMaleProbandIcon from '@/components/base/icons/pedigree-pregnancy-male-proband-icon';
import PedigreePregnancyProbandAffectedIcon from '@/components/base/icons/pedigree-pregnancy-proband-affected-icon';
import PedigreePregnancyProbandIcon from '@/components/base/icons/pedigree-pregnancy-proband-icon';
import PedigreeTerminationAffectedIcon from '@/components/base/icons/pedigree-termination-affected-icon';
import PedigreeTerminationIcon from '@/components/base/icons/pedigree-termination-icon';
import PedigreeUnknownAffectedIcon from '@/components/base/icons/pedigree-unknown-affected-icon';
import PedigreeUnknownAffectedNotSequencedIcon from '@/components/base/icons/pedigree-unknown-affected-not-sequenced-icon';
import PedigreeUnknownCarrierIcon from '@/components/base/icons/pedigree-unknown-carrier-icon';
import PedigreeUnknownDeceasedIcon from '@/components/base/icons/pedigree-unknown-deceased-icon';
import PedigreeUnknownNotAffectedIcon from '@/components/base/icons/pedigree-unknown-not-affected-icon';
import PedigreeUnknownNotSequencedIcon from '@/components/base/icons/pedigree-unknown-not-sequenced-icon';
import PedigreeUnknownProbandAffectedIcon from '@/components/base/icons/pedigree-unknown-proband-affected-icon';
import PedigreeUnknownProbandIcon from '@/components/base/icons/pedigree-unknown-proband-icon';
import type { IconType } from '@/components/base/icons/types';
import GenotypeQualityIndicator, {
  getGenotypeQualityTooltip,
} from '@/components/base/indicators/genotype-quality-indicator';
import { Badge } from '@/components/base/shadcn/badge';
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

export type PedigreeSex = 'male' | 'female' | 'unknown';

export type PregnancyOutcome = 'ongoing' | 'miscarriage' | 'ectopic' | 'termination';

export type PedigreePregnancy = {
  outcome: PregnancyOutcome;
  /** Shown with the date, for an ongoing pregnancy only */
  gestationalWeeks?: number;
  date?: string;
};

export type Zygosity = 'dizygotic' | 'monozygotic' | 'unknown';

export type PedigreeMember = {
  key: string;
  /** Already translated relation, e.g. "Mother" */
  label: string;
  /** Second line, e.g. the sample id or "Not sequenced" */
  sublabel?: string;
  sex: PedigreeSex;
  isProband?: boolean;
  isAffected?: boolean;
  isCarrier?: boolean;
  isDeceased?: boolean;
  /** Not sequenced members get a dashed symbol */
  isSequenced?: boolean;
  status?: 'error';
  /** Shown after the sublabel, never for a member that is not sequenced */
  genotypeQuality?: number;
  /** Zygosity of the variant (e.g. HET), shown as a badge under the symbol; never for a member that is not sequenced */
  zygosity?: string;
  /** Drawn as a pregnancy instead of a born person */
  pregnancy?: PedigreePregnancy;
};

type PedigreeDiagramProps = {
  father?: PedigreeMember;
  mother?: PedigreeMember;
  offspring: PedigreeMember[];
  /** The offspring are the fetuses of one pregnancy */
  multiplePregnancy?: { zygosity: Zygosity };
  className?: string;
};

type PedigreeVariant =
  | 'notAffected'
  | 'affected'
  | 'carrier'
  | 'deceased'
  | 'notSequenced'
  | 'affectedNotSequenced'
  | 'proband'
  | 'probandAffected';

const PEDIGREE_ICONS: Record<PedigreeSex, Record<PedigreeVariant, ComponentType<IconType>>> = {
  male: {
    notAffected: PedigreeMaleNotAffectedIcon,
    affected: PedigreeMaleAffectedIcon,
    carrier: PedigreeMaleCarrierIcon,
    deceased: PedigreeMaleDeceasedIcon,
    notSequenced: PedigreeMaleNotSequencedIcon,
    affectedNotSequenced: PedigreeMaleAffectedNotSequencedIcon,
    proband: PedigreeMaleProbandIcon,
    probandAffected: PedigreeMaleProbandAffectedIcon,
  },
  female: {
    notAffected: PedigreeFemaleNotAffectedIcon,
    affected: PedigreeFemaleAffectedIcon,
    carrier: PedigreeFemaleCarrierIcon,
    deceased: PedigreeFemaleDeceasedIcon,
    notSequenced: PedigreeFemaleNotSequencedIcon,
    affectedNotSequenced: PedigreeFemaleAffectedNotSequencedIcon,
    proband: PedigreeFemaleProbandIcon,
    probandAffected: PedigreeFemaleProbandAffectedIcon,
  },
  unknown: {
    notAffected: PedigreeUnknownNotAffectedIcon,
    affected: PedigreeUnknownAffectedIcon,
    carrier: PedigreeUnknownCarrierIcon,
    deceased: PedigreeUnknownDeceasedIcon,
    notSequenced: PedigreeUnknownNotSequencedIcon,
    affectedNotSequenced: PedigreeUnknownAffectedNotSequencedIcon,
    proband: PedigreeUnknownProbandIcon,
    probandAffected: PedigreeUnknownProbandAffectedIcon,
  },
};

type OngoingPregnancyVariant = 'notAffected' | 'affected' | 'proband' | 'probandAffected';

const ONGOING_PREGNANCY_ICONS: Record<PedigreeSex, Record<OngoingPregnancyVariant, ComponentType<IconType>>> = {
  male: {
    notAffected: PedigreePregnancyMaleIcon,
    affected: PedigreePregnancyMaleAffectedIcon,
    proband: PedigreePregnancyMaleProbandIcon,
    probandAffected: PedigreePregnancyMaleProbandAffectedIcon,
  },
  female: {
    notAffected: PedigreePregnancyFemaleIcon,
    affected: PedigreePregnancyFemaleAffectedIcon,
    proband: PedigreePregnancyFemaleProbandIcon,
    probandAffected: PedigreePregnancyFemaleProbandAffectedIcon,
  },
  unknown: {
    notAffected: PedigreePregnancyIcon,
    affected: PedigreePregnancyAffectedIcon,
    proband: PedigreePregnancyProbandIcon,
    probandAffected: PedigreePregnancyProbandAffectedIcon,
  },
};

const ICON_SIZE = 36;
// The icons draw squares and circles on 20 of their 24 units, diamonds on 24 and triangles on 16
const SQUARE_HALF = (ICON_SIZE * 10) / 24;
const DIAMOND_HALF = ICON_SIZE / 2;
const TRIANGLE_HALF = (ICON_SIZE * 8) / 24;
const COUPLE_GAP = 180;
const CHILD_GAP = 140;
const LABEL_SLOT = 140;
const TOP_ROW_Y = 24;
const SIBSHIP_Y = 96;
const BOTTOM_ROW_Y = 132;
// Lower than the born children, so the fetus lines can slant from one point
const MULTIPLE_PREGNANCY_ROW_Y = 168;
const ZYGOSITY_MARK_Y = (SIBSHIP_Y + MULTIPLE_PREGNANCY_ROW_Y - DIAMOND_HALF) / 2;
const LABEL_LINE_HEIGHT = 18;
const LABEL_FIRST_LINE = ICON_SIZE / 2 + 18;
const LABELS_HEIGHT = LABEL_FIRST_LINE + LABEL_LINE_HEIGHT + 8;
// Distance from the top of a 12px text line to its baseline
const TEXT_XS_ASCENT = 13;
const BADGE_GAP = 4;
const BADGE_HEIGHT = 22;
// Space taken under the symbol by the zygosity badge
const BADGE_SLOT = BADGE_GAP + BADGE_HEIGHT;
const LINE_CLASS = 'stroke-muted-foreground';

function getGenotypeQuality(member: PedigreeMember) {
  return member.isSequenced === false ? undefined : member.genotypeQuality;
}

function getZygosity(member: PedigreeMember) {
  return member.isSequenced === false ? undefined : member.zygosity;
}

/**
 * Space a row needs under its symbols when one of its members shows a badge.
 */
function getRowBadgeSlot(row: (PedigreeMember | undefined)[]) {
  return row.some(member => member && getZygosity(member)) ? BADGE_SLOT : 0;
}

/**
 * One icon per member: the icon set only draws some combinations of states, so the first match wins.
 */
function getVariant(member: PedigreeMember): PedigreeVariant {
  if (member.isProband) return member.isAffected ? 'probandAffected' : 'proband';
  if (member.isSequenced === false) return member.isAffected ? 'affectedNotSequenced' : 'notSequenced';
  if (member.isAffected) return 'affected';
  if (member.isDeceased) return 'deceased';
  if (member.isCarrier) return 'carrier';
  return 'notAffected';
}

/**
 * Only an ongoing pregnancy has the proband arrow, and no ectopic pregnancy is drawn affected.
 */
function getPregnancyIcon(member: PedigreeMember, { outcome }: PedigreePregnancy): ComponentType<IconType> {
  if (outcome === 'ongoing') {
    const icons = ONGOING_PREGNANCY_ICONS[member.sex];
    if (member.isProband) return member.isAffected ? icons.probandAffected : icons.proband;
    return member.isAffected ? icons.affected : icons.notAffected;
  }
  if (outcome === 'termination') return member.isAffected ? PedigreeTerminationAffectedIcon : PedigreeTerminationIcon;
  if (outcome === 'miscarriage' && member.isAffected) return PedigreeMiscarriageAffectedIcon;
  return PedigreeMiscarriageIcon;
}

function getIcon(member: PedigreeMember) {
  return member.pregnancy ? getPregnancyIcon(member, member.pregnancy) : PEDIGREE_ICONS[member.sex][getVariant(member)];
}

/**
 * Distance from the symbol's center to its top or side edge, where the lines stop.
 */
function getShapeHalf(member: PedigreeMember) {
  if (member.pregnancy && member.pregnancy.outcome !== 'ongoing') return TRIANGLE_HALF;
  return member.sex === 'unknown' ? DIAMOND_HALF : SQUARE_HALF;
}

/**
 * Third label line: the gestational age of an ongoing pregnancy, or "ECT".
 */
function getNote(member: PedigreeMember, t: TFunction<string, undefined>) {
  const pregnancy = member.pregnancy;
  if (pregnancy?.outcome === 'ectopic') return t('common.pedigree.ectopic');
  if (pregnancy?.outcome === 'ongoing' && pregnancy.gestationalWeeks !== undefined && pregnancy.date) {
    return t('common.pedigree.gestational_age', { weeks: pregnancy.gestationalWeeks, date: pregnancy.date });
  }
  return undefined;
}

type PedigreeSymbolProps = {
  member: PedigreeMember;
  note?: string;
  x: number;
  y: number;
};

function PedigreeSymbol({ member, note, x, y }: PedigreeSymbolProps) {
  const isError = member.status === 'error';
  const Icon = getIcon(member);
  const genotypeQuality = getGenotypeQuality(member);
  const zygosity = getZygosity(member);
  const labelY = y + LABEL_FIRST_LINE + (zygosity ? BADGE_SLOT : 0);
  const sublabelY = labelY + LABEL_LINE_HEIGHT;

  return (
    <g>
      <Icon
        size={ICON_SIZE}
        x={x - ICON_SIZE / 2}
        y={y - ICON_SIZE / 2}
        className={isError ? 'text-destructive' : 'text-foreground'}
      />

      {zygosity && (
        <foreignObject
          x={x - LABEL_SLOT / 2}
          y={y + ICON_SIZE / 2 + BADGE_GAP}
          width={LABEL_SLOT}
          height={BADGE_HEIGHT}
          className="overflow-visible"
        >
          <div className="flex justify-center">
            <Badge variant="outline" data-slot="pedigree-zygosity">
              {zygosity}
            </Badge>
          </div>
        </foreignObject>
      )}

      <text
        x={x}
        y={labelY}
        textAnchor="middle"
        className={cn('text-sm', {
          'fill-destructive font-semibold': isError,
          'fill-foreground': !isError,
          'font-semibold': member.isProband,
        })}
      >
        {member.label}
      </text>
      {member.sublabel && genotypeQuality === undefined && (
        <text x={x} y={sublabelY} textAnchor="middle" className="fill-muted-foreground text-xs">
          {member.sublabel}
        </text>
      )}
      {/* HTML line, so the GQ indicator keeps its look and tooltip */}
      {genotypeQuality !== undefined && (
        <foreignObject
          x={x - LABEL_SLOT / 2}
          y={sublabelY - TEXT_XS_ASCENT}
          width={LABEL_SLOT}
          height={LABEL_LINE_HEIGHT}
          className="overflow-visible"
        >
          <div className="flex items-center justify-center gap-1 whitespace-nowrap text-xs text-muted-foreground">
            {member.sublabel && (
              <>
                <span>{member.sublabel}</span>
                <span>·</span>
              </>
            )}
            <GenotypeQualityIndicator value={genotypeQuality} variant="inline" isFocusable={false} />
          </div>
        </foreignObject>
      )}
      {note && (
        <text x={x} y={sublabelY + LABEL_LINE_HEIGHT} textAnchor="middle" className="fill-muted-foreground text-xs">
          {note}
        </text>
      )}
    </g>
  );
}

const SEX_KEYS: Record<PedigreeSex, string> = {
  male: 'a11y.pedigree.male',
  female: 'a11y.pedigree.female',
  unknown: 'a11y.pedigree.unknown_sex',
};

const PREGNANCY_KEYS: Record<PregnancyOutcome, string> = {
  ongoing: 'a11y.pedigree.pregnancy',
  miscarriage: 'a11y.pedigree.miscarriage',
  ectopic: 'a11y.pedigree.ectopic',
  termination: 'a11y.pedigree.termination',
};

const ZYGOSITY_KEYS: Record<Zygosity, string> = {
  dizygotic: 'a11y.pedigree.dizygotic',
  monozygotic: 'a11y.pedigree.monozygotic',
  unknown: 'a11y.pedigree.unknown_zygosity',
};

/**
 * Text read by screen readers: everything the symbol shows, without repeating the labels.
 */
function getMemberDescription(member: PedigreeMember, t: TFunction<string, undefined>, zygosity?: Zygosity) {
  const probandLabel = t('a11y.pedigree.proband');
  const labelNamesProband = member.label.toLowerCase().includes(probandLabel.toLowerCase());
  const genotypeQuality = getGenotypeQuality(member);
  const variantZygosity = getZygosity(member);

  return [
    member.label,
    member.sublabel,
    variantZygosity && t('a11y.pedigree.variant_zygosity', { zygosity: variantZygosity }),
    genotypeQuality !== undefined &&
      `${t('common.genotype_quality.label')} ${Math.round(genotypeQuality)} (${getGenotypeQualityTooltip(genotypeQuality, t)})`,
    // "ECT" is read as its outcome below
    member.pregnancy?.outcome === 'ongoing' && getNote(member, t),
    member.pregnancy && t(PREGNANCY_KEYS[member.pregnancy.outcome]),
    zygosity && t(ZYGOSITY_KEYS[zygosity]),
    t(SEX_KEYS[member.sex]),
    member.isProband && !labelNamesProband && probandLabel,
    member.isAffected ? t('a11y.pedigree.affected') : t('a11y.pedigree.not_affected'),
    member.isCarrier && t('a11y.pedigree.carrier'),
    member.isDeceased && t('a11y.pedigree.deceased'),
    member.isSequenced === false && !member.sublabel && t('a11y.pedigree.not_sequenced'),
    member.status === 'error' && t('a11y.pedigree.failed'),
  ]
    .filter(Boolean)
    .join(', ');
}

type PedigreeLinesProps = {
  father?: PedigreeMember;
  mother?: PedigreeMember;
  offspring: PedigreeMember[];
  middle: number;
  fatherX: number;
  motherX: number;
  childrenX: number[];
  childrenEndY: number[];
  isMultiplePregnancy: boolean;
  zygosity?: Zygosity;
  /** The parents' badges push the children's lines down */
  rowShift: number;
};

function PedigreeLines({
  father,
  mother,
  offspring,
  middle,
  fatherX,
  motherX,
  childrenX,
  childrenEndY,
  isMultiplePregnancy,
  zygosity,
  rowShift,
}: PedigreeLinesProps) {
  const sibshipY = SIBSHIP_Y + rowShift;
  const zygosityMarkY = ZYGOSITY_MARK_Y + rowShift;
  // Where a fetus line crosses the height of the zygosity marks
  const fetusLineX = (index: number) =>
    middle + ((childrenX[index] - middle) * (zygosityMarkY - sibshipY)) / (childrenEndY[index] - sibshipY);

  return (
    <>
      <g className={LINE_CLASS} strokeWidth={2}>
        <line
          x1={father ? fatherX + getShapeHalf(father) : middle}
          y1={TOP_ROW_Y}
          x2={mother ? motherX - getShapeHalf(mother) : middle}
          y2={TOP_ROW_Y}
        />
        {offspring.length === 1 && <line x1={middle} y1={TOP_ROW_Y} x2={middle} y2={childrenEndY[0]} />}
        {offspring.length > 1 && <line x1={middle} y1={TOP_ROW_Y} x2={middle} y2={sibshipY} />}
        {offspring.length > 1 && !isMultiplePregnancy && (
          <>
            <line x1={childrenX[0]} y1={sibshipY} x2={childrenX[childrenX.length - 1]} y2={sibshipY} />
            {offspring.map((child, index) => (
              <line
                key={child.key}
                x1={childrenX[index]}
                y1={sibshipY}
                x2={childrenX[index]}
                y2={childrenEndY[index]}
              />
            ))}
          </>
        )}
        {isMultiplePregnancy &&
          offspring.map((child, index) => (
            <line key={child.key} x1={middle} y1={sibshipY} x2={childrenX[index]} y2={childrenEndY[index]} />
          ))}
        {zygosity === 'monozygotic' && (
          <line
            data-slot="pedigree-monozygotic-bar"
            x1={fetusLineX(0)}
            y1={zygosityMarkY}
            x2={fetusLineX(offspring.length - 1)}
            y2={zygosityMarkY}
          />
        )}
      </g>
      {zygosity === 'unknown' &&
        offspring.slice(1).map((child, index) => (
          <text
            key={child.key}
            data-slot="pedigree-unknown-zygosity"
            x={(fetusLineX(index) + fetusLineX(index + 1)) / 2}
            y={zygosityMarkY}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-foreground text-sm font-semibold"
          >
            ?
          </text>
        ))}
    </>
  );
}

function getChildrenY(hasParents: boolean, isMultiplePregnancy: boolean, rowShift: number) {
  if (!hasParents) return TOP_ROW_Y;
  return (isMultiplePregnancy ? MULTIPLE_PREGNANCY_ROW_Y : BOTTOM_ROW_Y) + rowShift;
}

function PedigreeDiagram({ father, mother, offspring, multiplePregnancy, className }: PedigreeDiagramProps) {
  const { t } = useI18n();
  const hasParents = Boolean(father || mother);
  const isMultiplePregnancy = Boolean(multiplePregnancy) && offspring.length > 1;
  const zygosity = isMultiplePregnancy ? multiplePregnancy?.zygosity : undefined;
  const childrenSpan = Math.max(offspring.length - 1, 0) * CHILD_GAP;
  const width = Math.max(childrenSpan, hasParents ? COUPLE_GAP : 0) + LABEL_SLOT;
  const middle = width / 2;
  const fatherX = middle - COUPLE_GAP / 2;
  const motherX = middle + COUPLE_GAP / 2;
  const parentsBadgeSlot = getRowBadgeSlot([father, mother]);
  const childrenBadgeSlot = getRowBadgeSlot(offspring);
  const childrenY = getChildrenY(hasParents, isMultiplePregnancy, parentsBadgeSlot);
  const childrenX = offspring.map((_, index) => middle - childrenSpan / 2 + index * CHILD_GAP);
  const childrenEndY = offspring.map(child => childrenY - getShapeHalf(child));
  const notes = offspring.map(child => getNote(child, t));
  const height = childrenY + LABELS_HEIGHT + childrenBadgeSlot + (notes.some(Boolean) ? LABEL_LINE_HEIGHT : 0);
  const members = [father, mother, ...offspring].filter((member): member is PedigreeMember => Boolean(member));

  return (
    <div className={className}>
      <svg
        aria-hidden
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="max-w-full overflow-visible"
      >
        {hasParents && (
          <PedigreeLines
            father={father}
            mother={mother}
            offspring={offspring}
            middle={middle}
            fatherX={fatherX}
            motherX={motherX}
            childrenX={childrenX}
            childrenEndY={childrenEndY}
            isMultiplePregnancy={isMultiplePregnancy}
            zygosity={zygosity}
            rowShift={parentsBadgeSlot}
          />
        )}

        {father && <PedigreeSymbol member={father} note={getNote(father, t)} x={fatherX} y={TOP_ROW_Y} />}
        {mother && <PedigreeSymbol member={mother} note={getNote(mother, t)} x={motherX} y={TOP_ROW_Y} />}
        {offspring.map((child, index) => (
          <PedigreeSymbol key={child.key} member={child} note={notes[index]} x={childrenX[index]} y={childrenY} />
        ))}
      </svg>

      <ul className="sr-only" aria-label={t('a11y.pedigree.members')}>
        {members.map(member => (
          <li key={member.key}>{getMemberDescription(member, t, offspring.includes(member) ? zygosity : undefined)}</li>
        ))}
      </ul>
    </div>
  );
}

export default PedigreeDiagram;
