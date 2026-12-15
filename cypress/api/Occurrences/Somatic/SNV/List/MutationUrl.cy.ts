/// <reference types="cypress"/>
import { data } from 'pom/shared/Data';
import { getUrlLink } from 'pom/shared/Utils';

describe('Occurrences - Somatic - SNV - List - Mutation URL', () => {
  it('CMC mutation URL', () => {
    const Auth = Cypress.expose('globalData').Authorization;
    const body: string = `{
      "limit": 10,
      "page_index": 0,
      "sqon": ${data.variantSomatic.sqon}
    }`;

    cy.apiCall('POST', `occurrences/somatic/snv/${data.caseSomatic.case}/${data.caseSomatic.seq.seq_id}/${data.caseSomatic.task_tn.task_id}/list`, body, Auth.token).then(res => {
      expect(res.status).to.eq(200);
      const occurrence = res.body.find((item: { locus_id: string }) => item.locus_id === data.variantSomatic.locus_id);
      expect(occurrence, 'occurrence of the somatic variant').to.exist;
      expect(occurrence.cmc_mutation_url).to.eq(getUrlLink('cmc', data.variantSomatic));
    });
  });
});
