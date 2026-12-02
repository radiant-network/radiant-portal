import { http, HttpResponse } from 'msw';
import { SWRConfig } from 'swr';
import { afterEach, describe, expect, it } from 'vitest';

import i18n from '@/components/.storybook/i18n';
import type { PortalConfig } from '@/components/cores/applications-config';
import { renderWithProviders } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import SequencingInformationsDialog from './sequencing-information-dialog';

const config = { portal: { name: '', default_language: 'en', navigation: {} } } as unknown as PortalConfig;

type Codes = { strategy: string; readTechnology: string; platform: string; sampleType: string; histology: string };

async function renderDialog(language: string, codes: Codes) {
  worker.use(
    http.get('*/api/:tenant/sequencing/:seqId/details', () =>
      HttpResponse.json({
        seq_id: 1,
        patient_id: 3,
        submitter_sample_id: 'S1',
        experimental_strategy_code: codes.strategy,
        experimental_strategy_name: 'English name from the API',
        sequencing_read_technology_code: codes.readTechnology,
        sequencing_read_technology_name: 'English name from the API',
        platform_code: codes.platform,
        sample_type_code: codes.sampleType,
        histology_code: codes.histology,
      }),
    ),
  );
  await i18n.changeLanguage(language);

  return renderWithProviders(
    <SWRConfig value={{ provider: () => new Map() }}>
      <SequencingInformationsDialog open seqId="1" onClose={() => {}} />
    </SWRConfig>,
    { config },
  );
}

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('Sequencing information dialog value sets', () => {
  it.each([
    ['en', ['Whole Exome Sequencing', 'Long Read', 'PacBio', 'Solid Tissue', 'Tumoral']],
    ['fr', ["Séquençage de l'exome entier", 'Lecture longue', 'PacBio', 'Tissu solide', 'Tumoral']],
  ])(
    'shows the strategy name, read technology, platform, sample type and histology in %s',
    async (language, labels) => {
      const screen = await renderDialog(language, {
        strategy: 'wxs',
        readTechnology: 'long_read',
        platform: 'pacbio',
        sampleType: 'solid_tissue',
        histology: 'tumoral',
      });

      await expect.element(screen.getByText('wxs', { exact: true })).toBeVisible();
      for (const label of labels) {
        await expect.element(screen.getByText(label, { exact: true })).toBeInTheDocument();
      }
      await expect.element(screen.getByText('English name from the API')).not.toBeInTheDocument();
    },
  );

  it('shows the code of a value without a key', async () => {
    const codes = {
      strategy: 'strategy_x',
      readTechnology: 'technology_x',
      platform: 'platform_x',
      sampleType: 'type_x',
      histology: 'histology_x',
    };
    const screen = await renderDialog('fr', codes);

    await expect.element(screen.getByText('technology_x', { exact: true })).toBeVisible();
    for (const code of ['platform_x', 'type_x', 'histology_x']) {
      await expect.element(screen.getByText(code, { exact: true })).toBeVisible();
    }
    await expect.element(screen.getByText('strategy_x', { exact: true }).first()).toBeVisible();
  });
});
