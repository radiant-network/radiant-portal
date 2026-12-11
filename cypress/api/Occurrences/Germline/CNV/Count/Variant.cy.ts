/// <reference types="cypress"/>
import { tableCNVFacets } from 'pom/pages/CaseEntity_Variants_Facets';
import { findSectionData } from 'pom/shared/Utils';

describe('Occurrences - Germline - CNV - Count - Variant', () => {
  let response: any;
  let Auth: any;
  let case_id: string;
  let seq_id: string;
  let task_id: string;
  let globalData: any;

  before(() => {
    globalData = Cypress.expose('globalData');
    Auth = globalData.Authorization;
    case_id = globalData.Count.case_id;
    seq_id = globalData.Count.seq_id;
    task_id = globalData.Count.cnv.task_id;
  });

  const sectionData = findSectionData(tableCNVFacets, 'Variant');

  const shouldCount = (facetData: { field: string; value: string; op: string; count: number }) => {
    cy.fixture('RequestBody/ApplyFacet.json').then(fixture => {
      const body = JSON.parse(JSON.stringify(fixture).replace('_FIELD', facetData.field).replace('_VALUE', facetData.value).replace('_OP', facetData.op));

      cy.apiCall('POST', `occurrences/germline/cnv/${case_id}/${seq_id}/${task_id}/count`, body, Auth.token).then(res => {
        response = res;
        expect(response.status).to.eq(200);
        expect(response.body.count).to.eq(facetData.count);
      });
    });
  };

  sectionData.facets.forEach(facet => {
    it(`${facet.name}`, () => {
      const facetData = globalData.Count.cnv[sectionData.section].find((f: { field: string }) => f.field === facet.apiField);

      if (!facetData) {
        throw new Error(`Facet data for "${facet.apiField}" not found in globalData.Count.cnv${sectionData.section}`);
      }

      shouldCount(facetData);
    });
  });

  it('Copy Number - Bucket', () => {
    shouldCount(globalData.Count.cnv.copyNumberBucket);
  });
});
