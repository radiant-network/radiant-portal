/// <reference types="cypress"/>

/* eslint-disable @typescript-eslint/no-unused-vars */
declare namespace Cypress {
  interface Chainable {
    // apiCommands
    apiCall(method: string, query: string, body: string, token: string, retries?: number): Cypress.Chainable;
    apiCallInTenant(tenant: string, method: string, query: string, body: string, token: string, retries?: number): Cypress.Chainable;
    ensureReferenceSavedFilters(token: string): Cypress.Chainable;
    getToken(): Chainable<string>;
    getUsername(): Chainable<string>;
    getUserId(token: string): Chainable<string>;
    mockUiPreferences(): cy & CyEventEmitter;
    validateAcceptedBatchResponse(response: any, batch_type: string): cy & CyEventEmitter;
    validateItemCount(response: any, count: number, field?: string): cy & CyEventEmitter;
    validateMessage(response: any, message: string): cy & CyEventEmitter;
    validateReport(response: any, level: string, code: string, message: string, path: string): cy & CyEventEmitter;
    validateSuccessBatchProcessed(response: any, batch_type: string, batch_id: string, creator?: string): cy & CyEventEmitter;
    validateSummary(response: any, created: number, updated: number, skipped: number, errors: number): cy & CyEventEmitter;
    waitForBatchStatus(batchId: string, token: string, expectedStatus: string = 'SUCCESS', maxRetries: number = 10): Cypress.Chainable;

    // commands
    clickAndWait(options?: Partial<ClickOptions>): Chainable<Element>;
    handleColumnNotFound(column: string): cy & CyEventEmitter;
    login(): cy & CyEventEmitter;
    logout(): cy & CyEventEmitter;
    resetColumns(): cy & CyEventEmitter;
    setLang(lang: string): cy & CyEventEmitter;
    visitAndIntercept(url: string, methodHTTP: string, routeMatcher: string, nbCalls: number): cy & CyEventEmitter;
    visitAdminAnalysisCatalogPage(): cy & CyEventEmitter;
    visitCasesPage(): cy & CyEventEmitter;
    visitFilesPage(): cy & CyEventEmitter;
    visitCaseFilesPage(caseID: string): cy & CyEventEmitter;
    visitCaseVariantsPage(caseID: string, seqId: string, type: string, options?: string | { sqon?: string; cohort?: 'TN' | 'TO' }): cy & CyEventEmitter;
    waitWhileLoad(ms: number): cy & CyEventEmitter;
  }
}
