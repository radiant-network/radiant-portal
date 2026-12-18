/// <reference types="cypress"/>
import createUUID from './createUUID';
import { CommonSelectors } from 'pom/shared/Selectors';
import { oneMinute } from 'pom/shared/Utils';
import 'cypress-real-events';
import { CaseEntity_Variants_CNV_Table } from 'pom/pages/CaseEntity_Variants_CNV_Table';
import { CaseEntity_Variants_QueryBuilder } from 'pom/pages/CaseEntity_Variants_QueryBuilder';

// Public configuration getter (non-sensitive values)
const getExpose = (key: string): string => {
  return Cypress.expose(key) || '';
};

/**
 * Clicks an element and waits for loading to complete.
 * @param subject The element to click.
 * @param options Click options to pass to Cypress.
 */
Cypress.Commands.add('clickAndWait', { prevSubject: 'element' }, (subject, options) => {
  cy.wrap(subject).click(options);
  cy.waitWhileLoad(oneMinute);
});

/**
 * Handle when the column is not found.
 * @param column The column not found.
 */
Cypress.Commands.add('handleColumnNotFound', (column: string) => {
  throw new Error(`Error: "Column ${column} not found"`);
});

/**
 * Performs OAuth-based login using Keycloak authentication (simplified for Radiant Portal).
 * Creates a session that can be cached across test specs.
 */
Cypress.Commands.add('login', () => {
  cy.session(
    ['user'],
    () => {
      cy.env(['user_username', 'user_password']).then(({ user_username, user_password }) => {
        cy.request({
          url: `${getExpose('keycloak_host')}/realms/${getExpose('keycloak_realm')}/protocol/openid-connect/auth`,
          qs: {
            client_id: getExpose('keycloak_client'),
            redirect_uri: getExpose('keycloak_redirect_uri') || Cypress.config('baseUrl'),
            kc_idp_hint: null,
            scope: 'openid',
            state: createUUID(),
            nonce: createUUID(),
            response_type: 'code',
            response_mode: 'fragment',
          },
        }).then(response => {
          const html: HTMLElement = document.createElement('html');
          html.innerHTML = response.body;

          // Server-rendered themes expose `loginAction` as the login <form>'s `action` attribute.
          // Keycloakify themes render the <form> client-side, so fall back to `loginAction` in the
          // inline kcContext script (read with a regex, never eval-ed).
          const forms = Array.from(html.querySelectorAll('form'));
          const loginForm = forms.find(f => (f.getAttribute('action') ?? '').includes('login-actions/authenticate')) ?? html.querySelector<HTMLFormElement>('#kc-form-login') ?? forms[0];
          const kcLoginAction = /"loginAction"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(response.body)?.[1];
          const loginUrl: string = loginForm?.getAttribute('action') ?? (kcLoginAction ? JSON.parse(kcLoginAction) : '');

          return cy.request({
            form: true,
            method: 'POST',
            url: loginUrl,
            followRedirect: false,
            body: {
              username: user_username,
              password: user_password,
            },
          });
        });
      });
    },
    {
      validate() {
        // Simple validation - just check we're not on the auth server. Any Keycloak URL
        // contains '/realms/' (same check logout() uses), so this is environment-independent.
        cy.visit('/', { failOnStatusCode: false });
        cy.url().should('not.contain', '/realms/');
      },
      cacheAcrossSpecs: true,
    }
  );
});

/**
 * Logs out the current user.
 */
Cypress.Commands.add('logout', () => {
  cy.visit('/');
  cy.waitWhileLoad(oneMinute);
  cy.get(CommonSelectors.userIcon).eq(0).should('be.visible').click();
  cy.get(`${CommonSelectors.menuPopper} ${CommonSelectors.logoutIcon}`).click();
  cy.url().should('include', '/realms/');
});

/**
 * Resets all table columns to their default configuration.
 */
Cypress.Commands.add('resetColumns', () => {
  cy.get(CommonSelectors.settingsIcon).clickAndWait({ force: true });
  cy.get(`${CommonSelectors.settingsPopper} ${CommonSelectors.resetButton}`).click({ force: true });
  cy.get(CommonSelectors.settingsIcon).clickAndWait({ force: true });
  cy.get(CommonSelectors.settingsPopper).should('not.exist');
});

/**
 * Set the language of the application.
 * @param lang The language to set (FR|EN).
 */
Cypress.Commands.add('setLang', (lang: string) => {
  cy.get(CommonSelectors.langButton)
    .contains(/^(FR|EN)$/)
    .invoke('text')
    .then(invokeText => {
      if (invokeText.includes(lang)) {
        cy.get(CommonSelectors.langButton).contains(lang).clickAndWait({ force: true });
      }
    });
});

/**
 * Visits a URL and intercepts API calls, waiting for a specified number of requests.
 * @param url The app URL to visit, tenant-prefixed by the command (e.g. '/case').
 * @param methodHTTP The HTTP method to intercept.
 * @param routeMatcher The route pattern to match for interception.
 * @param nbCalls The number of API calls to wait for.
 */
Cypress.Commands.add('visitAndIntercept', (url: string, methodHTTP: string, routeMatcher: string, nbCalls: number) => {
  cy.intercept(methodHTTP, routeMatcher).as('routeMatcher');

  cy.visit(`/${Cypress.expose('api_tenant')}${url}`, { failOnStatusCode: false });

  for (let i = 0; i < nbCalls; i++) {
    cy.wait('@routeMatcher', { timeout: oneMinute });
  }

  cy.waitWhileLoad(oneMinute);
});

/**
 * Visits the cases page.
 */
Cypress.Commands.add('visitCasesPage', () => {
  cy.visitAndIntercept('/case', 'POST', '**/cases/search', 1);

  cy.setLang('EN');
  cy.resetColumns();
});

/**
 * Visits the analysis catalog section of the admin page.
 */
Cypress.Commands.add('visitAdminAnalysisCatalogPage', () => {
  cy.visitAndIntercept('/admin?section=analysis_catalog', 'GET', '**/analysis_catalog', 1);

  cy.setLang('EN');
});

/**
 * Visits the files page.
 */
Cypress.Commands.add('visitFilesPage', () => {
  cy.visitAndIntercept('/file', 'POST', '**/documents/search', 1);

  cy.setLang('EN');
  cy.resetColumns();
});

/**
 * Visits the case files page for a specific case.
 * @param caseId The case ID to visit.
 */
Cypress.Commands.add('visitCaseFilesPage', (caseId: string) => {
  cy.visitAndIntercept(`/case/entity/${caseId}?tab=files`, 'POST', '**/documents/search', 1);

  cy.setLang('EN');
  cy.resetColumns();
});

/**
 * Visits the case variants page for a specific case.
 * @param caseId The case ID to visit.
 * @param seqId The seq ID to visit.
 * @param type The type of variants (SNV | CNV).
 * @param options Optional `sqon` query filter (JSON string) and, for a somatic case, the `cohort` sub-tab to open.
 */
Cypress.Commands.add('visitCaseVariantsPage', (caseId: string, seqId: string, type: string, options: string | { sqon?: string; cohort?: 'TN' | 'TO' } = {}) => {
  const { sqon, cohort } = typeof options === 'string' ? { sqon: options, cohort: undefined } : options;
  const section = cohort ? `&variant_section=snv-${cohort.toLowerCase()}` : '';
  const url = `/case/entity/${caseId}?tab=variants&seq_id=${seqId}${section}`;

  if (type === 'SNV') {
    if (sqon == undefined) {
      cy.visitAndIntercept(url, 'POST', '**/list', 1);
    } else {
      cy.intercept('POST', '**/list', interception => {
        const mockBody = { ...interception.body };
        mockBody.sqon = JSON.parse(sqon);
        interception.alias = 'postListSNV';
        interception.body = mockBody;
      });
      cy.visit(`/${Cypress.expose('api_tenant')}${url}`, { failOnStatusCode: false });
      cy.wait('@postListSNV');
    }
  } else if (type === 'CNV') {
    cy.visitAndIntercept(url, 'POST', '**/list', 1);

    if (sqon == undefined) {
      cy.intercept('POST', '**/list').as('postListCNV');
      CaseEntity_Variants_CNV_Table.actions.clickToggle();
      cy.wait('@postListCNV');
    } else {
      cy.intercept('POST', '**/list', interception => {
        const mockBody = { ...interception.body };
        mockBody.sqon = JSON.parse(sqon);
        interception.alias = 'postListCNV';
        interception.body = mockBody;
      });
      CaseEntity_Variants_CNV_Table.actions.clickToggle();
      cy.wait('@postListCNV');
    }
  }

  cy.setLang('EN');
  cy.resetColumns();
  CaseEntity_Variants_QueryBuilder.actions.forceCheckToggleLabels();
});

/**
 * Waits for loading indicators to disappear within a specified timeout.
 * @param ms The maximum time to wait in milliseconds.
 */
Cypress.Commands.add('waitWhileLoad', (ms: number) => {
  const start = new Date().getTime();

  function checkForLoadIndicator(): any {
    cy.wait(500);
    const now = new Date().getTime();
    if (now - start > ms) {
      throw new Error(`Timed out after ${ms}ms waiting for load indicator to disappear`);
    }

    return cy.get('body').then($body => {
      if ($body.find(CommonSelectors.loadIndicator).length > 0) {
        return checkForLoadIndicator();
      }
    });
  }

  return checkForLoadIndicator();
});

/**
 * Overrides the default Cypress log command to use a custom task logger.
 * @param subject The original log subject.
 * @param message The message to log.
 */
Cypress.Commands.overwrite('log', (subject, message) => cy.task('log', message));
