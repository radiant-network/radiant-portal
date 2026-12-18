import type { AnalysisCatalogResult } from '@/api/api';

export function localizedAnalysisName(analysis: AnalysisCatalogResult, language: string) {
  return (language === 'fr' && analysis.name_fr) || analysis.name_en;
}
