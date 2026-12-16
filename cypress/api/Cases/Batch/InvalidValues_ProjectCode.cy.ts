/// <reference types="cypress"/>
import { apiMessages } from '@/apiMessages';

describe('Cases - Batch - Invalid values - Project code', () => {
  let response: any;

  before(() => {
    const Auth = Cypress.expose('globalData').Authorization;
    const body: string = `{
      "cases": [
        {
        "submitter_case_id": "Cypress0001",
        "type": "germline",
        "status_code": "completed",
        "project_code": "Cypress",
        "diagnostic_lab_code": "CHUSJ",
        "primary_condition_code_system": "Cypress",
        "primary_condition_value": "Cypress",
        "priority_code": "Cypress",
        "category_code": "postnatal",
        "analysis_code": "Cypress",
        "resolution_status_code": "Cypress",
        "note": "Cypress",
        "ordering_physician": "Cypress",
        "ordering_organization_code": "Cypress",
        "patients": [
            {
            "affected_status_code": "affected",
            "submitter_patient_id": "Cypress0001",
            "patient_organization_code": "Cypress",
            "relation_to_proband_code": "proband"
            }
        ],
        "sequencing_experiments": [
            {
            "aliquot": "Cypress0001",
            "sample_organization_code": "Cypress",
            "submitter_sample_id": "Cypress0001"
            }
        ]
        }
      ]
    }`;

    cy.apiCall('POST', 'cases/batch?dry_run=true', body, Auth.token).then(res => {
      response = res;
    });
  });

  it('Request status', () => {
    expect(response.status).to.eq(400);
  });

  it('Message', () => {
    cy.validateMessage(response, apiMessages.ImmediateError('CreateCaseBatchBody.Cases[0]', 'ProjectCode', 'isdefault'));
  });
});
