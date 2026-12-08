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
import { useI18n } from '@/components/hooks/i18n';
import { cn } from '@/components/lib/utils';

export type PedigreeSex = 'male' | 'female' | 'unknown';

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
};

type PedigreeDiagramProps = {
  father?: PedigreeMember;
  mother?: PedigreeMember;
  offspring: PedigreeMember[];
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

const ICON_SIZE = 36;
// The icons draw squares and circles on 20 of their 24 units, diamonds on all 24
const SHAPE_HALF: Record<PedigreeSex, number> = {
  male: (ICON_SIZE * 10) / 24,
  female: (ICON_SIZE * 10) / 24,
  unknown: ICON_SIZE / 2,
};
const COUPLE_GAP = 180;
const CHILD_GAP = 140;
const LABEL_SLOT = 140;
const TOP_ROW_Y = 24;
const SIBSHIP_Y = 96;
const BOTTOM_ROW_Y = 132;
const LABEL_LINE_HEIGHT = 18;
const LABEL_FIRST_LINE = ICON_SIZE / 2 + 18;
const LABELS_HEIGHT = LABEL_FIRST_LINE + LABEL_LINE_HEIGHT + 8;
// Distance from the top of a 12px text line to its baseline
const TEXT_XS_ASCENT = 13;
const LINE_CLASS = 'stroke-muted-foreground';

function getGenotypeQuality(member: PedigreeMember) {
  return member.isSequenced === false ? undefined : member.genotypeQuality;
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

type PedigreeSymbolProps = {
  member: PedigreeMember;
  x: number;
  y: number;
};

function PedigreeSymbol({ member, x, y }: PedigreeSymbolProps) {
  const isError = member.status === 'error';
  const Icon = PEDIGREE_ICONS[member.sex][getVariant(member)];
  const genotypeQuality = getGenotypeQuality(member);
  const sublabelY = y + LABEL_FIRST_LINE + LABEL_LINE_HEIGHT;

  return (
    <g>
      <Icon
        size={ICON_SIZE}
        x={x - ICON_SIZE / 2}
        y={y - ICON_SIZE / 2}
        className={isError ? 'text-destructive' : 'text-foreground'}
      />

      <text
        x={x}
        y={y + LABEL_FIRST_LINE}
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
    </g>
  );
}

const SEX_KEYS: Record<PedigreeSex, string> = {
  male: 'a11y.pedigree.male',
  female: 'a11y.pedigree.female',
  unknown: 'a11y.pedigree.unknown_sex',
};

/**
 * Text read by screen readers: everything the symbol shows, without repeating the labels.
 */
function getMemberDescription(member: PedigreeMember, t: TFunction<string, undefined>) {
  const probandLabel = t('a11y.pedigree.proband');
  const labelNamesProband = member.label.toLowerCase().includes(probandLabel.toLowerCase());
  const genotypeQuality = getGenotypeQuality(member);

  return [
    member.label,
    member.sublabel,
    genotypeQuality !== undefined &&
      `${t('common.genotype_quality.label')} ${Math.round(genotypeQuality)} (${getGenotypeQualityTooltip(genotypeQuality, t)})`,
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

function PedigreeDiagram({ father, mother, offspring, className }: PedigreeDiagramProps) {
  const { t } = useI18n();
  const hasParents = Boolean(father || mother);
  const childrenSpan = Math.max(offspring.length - 1, 0) * CHILD_GAP;
  const width = Math.max(childrenSpan, hasParents ? COUPLE_GAP : 0) + LABEL_SLOT;
  const middle = width / 2;
  const fatherX = middle - COUPLE_GAP / 2;
  const motherX = middle + COUPLE_GAP / 2;
  const childrenY = hasParents ? BOTTOM_ROW_Y : TOP_ROW_Y;
  const childrenX = offspring.map((_, index) => middle - childrenSpan / 2 + index * CHILD_GAP);
  const height = childrenY + LABELS_HEIGHT;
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
          <g className={LINE_CLASS} strokeWidth={2}>
            <line
              x1={father ? fatherX + SHAPE_HALF[father.sex] : middle}
              y1={TOP_ROW_Y}
              x2={mother ? motherX - SHAPE_HALF[mother.sex] : middle}
              y2={TOP_ROW_Y}
            />
            {offspring.length === 1 && (
              <line x1={middle} y1={TOP_ROW_Y} x2={middle} y2={childrenY - SHAPE_HALF[offspring[0].sex]} />
            )}
            {offspring.length > 1 && (
              <>
                <line x1={middle} y1={TOP_ROW_Y} x2={middle} y2={SIBSHIP_Y} />
                <line x1={childrenX[0]} y1={SIBSHIP_Y} x2={childrenX[childrenX.length - 1]} y2={SIBSHIP_Y} />
                {offspring.map((child, index) => (
                  <line
                    key={child.key}
                    x1={childrenX[index]}
                    y1={SIBSHIP_Y}
                    x2={childrenX[index]}
                    y2={childrenY - SHAPE_HALF[child.sex]}
                  />
                ))}
              </>
            )}
          </g>
        )}

        {father && <PedigreeSymbol member={father} x={fatherX} y={TOP_ROW_Y} />}
        {mother && <PedigreeSymbol member={mother} x={motherX} y={TOP_ROW_Y} />}
        {offspring.map((child, index) => (
          <PedigreeSymbol key={child.key} member={child} x={childrenX[index]} y={childrenY} />
        ))}
      </svg>

      <ul className="sr-only" aria-label={t('a11y.pedigree.members')}>
        {members.map(member => (
          <li key={member.key}>{getMemberDescription(member, t)}</li>
        ))}
      </ul>
    </div>
  );
}

export default PedigreeDiagram;
