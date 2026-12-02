import { describe, it } from 'vitest';

import { GetGermlineVariantConditionsPanelTypeEnum } from '@/api/api';
import i18n from '@/components/.storybook/i18n';
import {
  expectColumnHeaders,
  expectColumnSettings,
  expectDefaultDisplay,
  type ExpectedColumnHeader,
  type ExpectedColumnSetting,
  renderColumnHeaders,
  renderDefaultTable,
} from '@/components/tests/column-headers';

import {
  conditionPhenotypeDefaultSettings,
  getConditionPhenotypeColumns,
  getPathogenicEvidenceColumns,
  pathogenicEvidenceDefaultSettings,
} from './table-settings';

const CLINVAR_SETTINGS: ExpectedColumnSetting[] = [
  { id: 'date_last_evaluated', visible: true, pinnable: true, sortable: false },
  { id: 'traits', visible: true, pinnable: true, sortable: true },
  { id: 'clinical_significance', visible: true, pinnable: true, sortable: true },
  { id: 'submission_count', visible: true, pinnable: true, sortable: true },
  { id: 'review_status_stars', visible: true, pinnable: true, sortable: true },
  { id: 'origins', visible: true, pinnable: true, sortable: false },
  { id: 'accession', visible: true, pinnable: false, sortable: false },
];

const CLINVAR_EN: ExpectedColumnHeader[] = [
  { id: 'date_last_evaluated', label: 'Evaluated', tooltip: 'Latest submission for this variant/condition' },
  { id: 'traits', label: 'Condition' },
  { id: 'clinical_significance', label: 'Classification' },
  {
    id: 'submission_count',
    label: 'Submissions',
    tooltip: 'Number of submitted interpretations for this variant/condition (RCV)',
  },
  { id: 'review_status_stars', label: 'Status' },
  { id: 'origins', label: 'Origin' },
  { id: 'accession', label: '' },
];

const CLINVAR_FR: ExpectedColumnHeader[] = [
  {
    id: 'date_last_evaluated',
    label: 'Évalué',
    tooltip: 'Soumission la plus récente pour cette combinaison de variant/condition',
  },
  { id: 'traits', label: 'Condition' },
  { id: 'clinical_significance', label: 'Classification' },
  {
    id: 'submission_count',
    label: 'Soumissions',
    tooltip: 'Nombre d’interprétations soumises pour cette combinaison de variant/condition (RCV)',
  },
  { id: 'review_status_stars', label: 'Statut' },
  { id: 'origins', label: 'Origine' },
  { id: 'accession', label: '' },
];

describe('ClinVar table columns', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getPathogenicEvidenceColumns(i18n.getFixedT('en')),
      pathogenicEvidenceDefaultSettings,
    );
    await expectDefaultDisplay(screen, CLINVAR_SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getPathogenicEvidenceColumns(i18n.getFixedT('en')),
      pathogenicEvidenceDefaultSettings,
    );
    await expectColumnSettings(screen, CLINVAR_SETTINGS);
    await expectColumnHeaders(screen, CLINVAR_EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getPathogenicEvidenceColumns(i18n.getFixedT('fr')),
      pathogenicEvidenceDefaultSettings,
    );
    await expectColumnHeaders(screen, CLINVAR_FR);
  }, 30_000);
});

const COND_PHEN_SETTINGS: ExpectedColumnSetting[] = [
  { id: 'panel_name', visible: true, pinnable: true, sortable: true },
  { id: 'inheritance_code', visible: true, pinnable: true, sortable: false },
  { id: 'panel_id', visible: true, pinnable: true, sortable: false },
];

const COND_PHEN_EN: ExpectedColumnHeader[] = [
  { id: 'panel_name', label: 'Condition' },
  { id: 'inheritance_code', label: 'Inheritance' },
  { id: 'panel_id', label: '' },
];

const COND_PHEN_FR: ExpectedColumnHeader[] = [
  { id: 'panel_name', label: 'Condition' },
  { id: 'inheritance_code', label: 'Hérédité' },
  { id: 'panel_id', label: '' },
];

describe('Condition phenotype table columns (OMIM, HPO and Orphanet)', () => {
  it('shows the default columns, in order, pinned by default where expected', async () => {
    const screen = await renderDefaultTable(
      getConditionPhenotypeColumns(i18n.getFixedT('en'), GetGermlineVariantConditionsPanelTypeEnum.Omim),
      conditionPhenotypeDefaultSettings,
    );
    await expectDefaultDisplay(screen, COND_PHEN_SETTINGS);
  }, 30_000);

  it('offers to pin and sort each column and shows its English label and tooltip', async () => {
    const screen = await renderColumnHeaders(
      getConditionPhenotypeColumns(i18n.getFixedT('en'), GetGermlineVariantConditionsPanelTypeEnum.Omim),
      conditionPhenotypeDefaultSettings,
    );
    await expectColumnSettings(screen, COND_PHEN_SETTINGS);
    await expectColumnHeaders(screen, COND_PHEN_EN);
  }, 30_000);

  it('shows the French label and tooltip of each column', async () => {
    const screen = await renderColumnHeaders(
      getConditionPhenotypeColumns(i18n.getFixedT('fr'), GetGermlineVariantConditionsPanelTypeEnum.Omim),
      conditionPhenotypeDefaultSettings,
    );
    await expectColumnHeaders(screen, COND_PHEN_FR);
  }, 30_000);
});
