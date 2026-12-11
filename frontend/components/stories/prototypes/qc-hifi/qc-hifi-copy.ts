import { useTranslation } from 'react-i18next';

const NBSP = ' ';

const EN = {
  'sections.label': 'QC sections',
  'sections.overview': 'Overview',
  'sections.gene_coverage': 'Gene coverage',
  'sections.metric_details': 'Metrics',
  'sample.label': 'Sample',
  'status.pass': 'Pass',
  'status.warning': 'Warning',
  'status.fail': 'Fail',
  'status.unmappable': 'Unmappable',
  'filters.gene': 'Filter by gene',
  'filters.gene_placeholder': 'e.g. BRAF',
  'filters.panel': 'Panel',
  'filters.all_genes': 'All genes',
  'filters.clear_search': 'Clear the gene filter',
  'panel.genes_one': '{{count}} gene',
  'panel.genes_other': '{{count}} genes',
  'panel.all_in_analysis': 'all in this analysis',
  'panel.missing': '{{count}} not in this analysis',
  'filters.uploaded_list': 'Uploaded list',
  'filters.criteria': 'Coverage criteria',
  'criteria_help.pass': 'Pass: {{cutoff}} of bases at {{depth}}x',
  'criteria_help.warning': 'Warning: {{floor}}–{{cutoff}}',
  'criteria_help.fail': 'Fail: below {{limit}}',
  'criteria_help.tints': 'Tints apply the same rule at each depth.',
  'filters.depth': 'Depth',
  'filters.cutoff': 'Bases ≥',
  'filters.reset': 'Reset',
  'filters.reset_tooltip': 'Reset to default ({{depth}}x, {{cutoff}})',
  'summary.all': 'All',
  'summary.all_genes': 'All genes of the analysis',
  'summary.uploaded_list': 'Uploaded list ({{count}})',
  'summary.genes_one': '{{count}} gene',
  'summary.genes_other': '{{count}} genes',
  'summary.criteria': '{{depth}}x on {{cutoff}} of bases',
  'table.gene': 'Gene',
  'table.status': 'Status',
  'table.size': 'Size (bp)',
  'table.mean': 'Mean Cov.',
  'table.pct': '% ≥ {{depth}}x',
  'table.open_in': 'Open In',
  'table.chromosome': 'chr{{chromosome}}',
  'actions.show_all_depths': 'Show all depths',
  'actions.export': 'Export (CSV)',
  'actions.remove_list': 'Remove the uploaded list',
  'upload.in_analysis': 'In this analysis ({{total}})',
  'upload.not_in_analysis': 'Not in this analysis ({{total}})',
  'upload.unknown': 'Unknown ({{total}})',
  'upload.matched_one': '{{count}} gene in this analysis',
  'upload.matched_other': '{{count}} genes in this analysis',
  'upload.not_in_analysis_one': '1 uploaded gene is not in this analysis',
  'upload.not_in_analysis_other': '{{count}} uploaded genes are not in this analysis',
  'upload.more': 'and {{count}} more',
  'upload.see_details': 'Click to see the details.',
  'empty.no_coverage_title': 'No gene coverage for this sample',
  'empty.no_coverage_description': 'The gene coverage report of this sample is not loaded yet.',
};

type CopyKey = keyof typeof EN;

const FR: Record<CopyKey, string> = {
  'sections.label': 'Sections du CQ',
  'sections.overview': 'Aperçu',
  'sections.gene_coverage': 'Couverture des gènes',
  'sections.metric_details': 'Métriques',
  'sample.label': 'Échantillon',
  'status.pass': 'Conforme',
  'status.warning': 'Attention',
  'status.fail': 'Échec',
  'status.unmappable': 'Non mappable',
  'filters.gene': 'Filtrer par gène',
  'filters.gene_placeholder': 'ex. BRAF',
  'filters.panel': 'Panel',
  'filters.all_genes': 'Tous les gènes',
  'filters.clear_search': 'Effacer le filtre de gène',
  'panel.genes_one': '{{count}} gène',
  'panel.genes_other': '{{count}} gènes',
  'panel.all_in_analysis': 'tous dans cette analyse',
  'panel.missing': '{{count}} hors de cette analyse',
  'filters.uploaded_list': 'Liste téléversée',
  'filters.criteria': 'Critères de couverture',
  'criteria_help.pass': `Conforme${NBSP}: {{cutoff}} des bases à {{depth}}x`,
  'criteria_help.warning': `Attention${NBSP}: {{floor}} à {{cutoff}}`,
  'criteria_help.fail': `Échec${NBSP}: moins de {{limit}}`,
  'criteria_help.tints': 'Les teintes appliquent la même règle à chaque profondeur.',
  'filters.depth': 'Profondeur',
  'filters.cutoff': 'Bases ≥',
  'filters.reset': 'Réinitialiser',
  'filters.reset_tooltip': 'Revenir aux valeurs par défaut ({{depth}}x, {{cutoff}})',
  'summary.all': 'Tous',
  'summary.all_genes': 'Tous les gènes de l’analyse',
  'summary.uploaded_list': 'Liste téléversée ({{count}})',
  'summary.genes_one': '{{count}} gène',
  'summary.genes_other': '{{count}} gènes',
  'summary.criteria': '{{depth}}x sur {{cutoff}} des bases',
  'table.gene': 'Gène',
  'table.status': 'Statut',
  'table.size': 'Taille (pb)',
  'table.mean': 'Couv. moyenne',
  'table.pct': '% ≥ {{depth}}x',
  'table.open_in': 'Ouvrir dans',
  'table.chromosome': 'chr{{chromosome}}',
  'actions.show_all_depths': 'Afficher toutes les profondeurs',
  'actions.export': 'Exporter (CSV)',
  'actions.remove_list': 'Retirer la liste téléversée',
  'upload.in_analysis': 'Dans cette analyse ({{total}})',
  'upload.not_in_analysis': 'Hors de cette analyse ({{total}})',
  'upload.unknown': 'Inconnus ({{total}})',
  'upload.matched_one': '{{count}} gène dans cette analyse',
  'upload.matched_other': '{{count}} gènes dans cette analyse',
  'upload.not_in_analysis_one': '1 gène téléversé ne fait pas partie de cette analyse',
  'upload.not_in_analysis_other': '{{count}} gènes téléversés ne font pas partie de cette analyse',
  'upload.more': 'et {{count}} de plus',
  'upload.see_details': 'Cliquez pour voir le détail.',
  'empty.no_coverage_title': 'Aucune couverture des gènes pour cet échantillon',
  'empty.no_coverage_description': 'Le rapport de couverture par gène de cet échantillon n’est pas encore chargé.',
};

type PluralKey = 'summary.genes' | 'panel.genes' | 'upload.matched' | 'upload.not_in_analysis';
type Vars = Record<string, string | number>;

function interpolate(text: string, vars: Vars = {}) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => String(vars[name] ?? ''));
}

// TODO: move to frontend/translations at handoff; local so the prototype touches no shared file
export function useQcCopy() {
  const { i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const dictionary = isFrench ? FR : EN;

  const c = (key: CopyKey, vars?: Vars) => interpolate(dictionary[key], vars);
  const plural = (key: PluralKey, count: number, vars?: Vars) =>
    interpolate(dictionary[`${key}_${count === 1 ? 'one' : 'other'}`], { count, ...vars });
  const percent = (value: number) => (isFrench ? `${value}${NBSP}%` : `${value}%`);

  return { c, plural, percent, isFrench };
}
