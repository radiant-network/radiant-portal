package server

import (
	"context"
	"maps"
	"net/http"
	"slices"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// caseOrgLookup is the slice of the auth repository the org resolvers need. Each method
// answers "which diagnosis labs does this resource belong to?" for one route family, and
// returns an empty slice for a resource that does not exist in the tenant.
type caseOrgLookup interface {
	OrgsForCase(ctx context.Context, tenantCode string, caseID int) ([]string, error)
	OrgsForNote(ctx context.Context, tenantCode, noteID string) ([]string, error)
	OrgsForDocument(ctx context.Context, tenantCode string, documentID int) ([]string, error)
	OrgsForSubmitterCases(ctx context.Context, tenantCode string, submitterCaseIDs []string) (map[string]string, error)
}

// OrgFromCaseParam resolves the org from the :case_id the route already names — occurrence
// flags, igv, and the v2 interpretation routes.
func OrgFromCaseParam(repo caseOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		return orgsForCaseID(c, repo, c.Param("case_id"))
	}
}

// OrgFromCaseBody resolves the org from the case_id in the request body (POST /notes). It
// binds through ShouldBindBodyWithJSON, which caches the raw body on the context, so the
// handler can bind the full payload again afterwards.
func OrgFromCaseBody(repo caseOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		var body struct {
			CaseID int `json:"case_id"`
		}
		if err := c.ShouldBindBodyWithJSON(&body); err != nil {
			// A malformed body is the handler's 400 to emit, not the gate's 403; it cannot
			// name a case, so it resolves to no org and is denied here.
			return nil, nil
		}
		return orgsForCase(c, repo, body.CaseID)
	}
}

// OrgFromNoteParam resolves the org through the note the route names, for the note writes
// that carry no case id of their own (PUT and DELETE /notes/:id).
func OrgFromNoteParam(repo caseOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		tenant, err := GetTenant(c)
		if err != nil {
			return nil, err
		}
		noteID := c.Param("id")
		// occurrence_note.id is a uuid; a malformed one would fault the query rather than
		// miss, so it is rejected as unattributable before reaching the database.
		if _, err := uuid.Parse(noteID); err != nil {
			return nil, nil
		}
		return repo.OrgsForNote(c.Request.Context(), *tenant, noteID)
	}
}

// OrgFromDocumentParam resolves the orgs through the cases a document is attached to
// (GET /documents/:document_id/download_url).
func OrgFromDocumentParam(repo caseOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		tenant, err := GetTenant(c)
		if err != nil {
			return nil, err
		}
		documentID, err := strconv.Atoi(c.Param("document_id"))
		if err != nil {
			return nil, nil
		}
		return repo.OrgsForDocument(c.Request.Context(), *tenant, documentID)
	}
}

type patientOrgLookup interface {
	OrgsForPatientKey(ctx context.Context, patientKey string) ([]string, error)
}

// OrgFromPatientKeyParam resolves the organization of the PCX patient the route names by its
// :patient_key, for the patient file downloads (PHI, checked at the patient's own organization).
func OrgFromPatientKeyParam(repo patientOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		key := c.Param("patient_key")
		if _, err := uuid.Parse(key); err != nil {
			return nil, nil
		}
		return repo.OrgsForPatientKey(c.Request.Context(), key)
	}
}

// OrgFromPatientLookupQuery resolves the organization the patient lookup names, where the caller must hold can_read_pii.
func OrgFromPatientLookupQuery(c *gin.Context) ([]string, error) {
	organizationCode, _ := patientLookupParams(c)
	return []string{organizationCode}, nil
}

func orgsForCaseID(c *gin.Context, repo caseOrgLookup, rawCaseID string) ([]string, error) {
	caseID, err := strconv.Atoi(rawCaseID)
	if err != nil {
		return nil, nil
	}
	return orgsForCase(c, repo, caseID)
}

func orgsForCase(c *gin.Context, repo caseOrgLookup, caseID int) ([]string, error) {
	if caseID == 0 {
		return nil, nil
	}
	tenant, err := GetTenant(c)
	if err != nil {
		return nil, err
	}
	return repo.OrgsForCase(c.Request.Context(), *tenant, caseID)
}

// caseBatchRecord is the slice of a case-batch record the gate reads: its diagnosis lab when
// the payload states it, and otherwise the submitter key to look the case up by. It fits the
// POST, PUT and PATCH bodies alike — only PATCH may omit the lab.
type caseBatchRecord struct {
	DiagnosticLabCode string `json:"diagnostic_lab_code"`
	SubmitterCaseID   string `json:"submitter_case_id"`
}

// OrgsFromCaseBatchBody resolves the labs a case-batch payload touches, for the all-of gate.
// A POST record is checked at its stated lab: the worker refuses an existing case. A PUT or PATCH
// record can move the case it names, so that case must exist and its current lab is checked too.
func OrgsFromCaseBatchBody(repo caseOrgLookup) OrgResolver {
	return func(c *gin.Context) ([]string, error) {
		tenant, err := GetTenant(c)
		if err != nil {
			return nil, err
		}

		var body struct {
			Cases []caseBatchRecord `json:"cases"`
		}
		if err := c.ShouldBindBodyWithJSON(&body); err != nil {
			return nil, nil
		}
		if len(body.Cases) == 0 {
			return nil, nil
		}

		orgs := map[string]bool{}
		submitterCaseIDs := []string{}
		seen := map[string]bool{}
		for _, record := range body.Cases {
			if record.DiagnosticLabCode != "" {
				orgs[record.DiagnosticLabCode] = true
				if c.Request.Method == http.MethodPost {
					continue
				}
			}
			if record.SubmitterCaseID == "" {
				return nil, nil
			}
			if !seen[record.SubmitterCaseID] {
				seen[record.SubmitterCaseID] = true
				submitterCaseIDs = append(submitterCaseIDs, record.SubmitterCaseID)
			}
		}

		if len(submitterCaseIDs) > 0 {
			resolved, err := repo.OrgsForSubmitterCases(c.Request.Context(), *tenant, submitterCaseIDs)
			if err != nil {
				return nil, err
			}
			for _, submitterCaseID := range submitterCaseIDs {
				lab, found := resolved[submitterCaseID]
				if !found {
					return nil, nil
				}
				orgs[lab] = true
			}
		}

		return slices.Sorted(maps.Keys(orgs)), nil
	}
}
