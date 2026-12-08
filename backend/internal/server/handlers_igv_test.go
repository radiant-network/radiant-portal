package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/test/testutils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func Test_IGVGetHandler_germline(t *testing.T) {
	igvRepo := &MockIGVRepository{
		// Return no IGV tracks to test that has_igv_files is set to false
		igvTracks: []types.IGVTrack{{
			SequencingExperimentId: 1,
			SampleId:               "sample_123",
			PatientId:              1,
			FamilyRole:             "proband",
			SexCode:                "male",
			DataTypeCode:           "alignment",
			FormatCode:             "cram",
			URL:                    "s3://example.com/file.cram",
		}, {
			SequencingExperimentId: 1,
			SampleId:               "sample_123",
			PatientId:              1,
			FamilyRole:             "proband",
			SexCode:                "male",
			DataTypeCode:           "alignment",
			FormatCode:             "crai",
			URL:                    "s3://example.com/file.crai",
		}},
	}
	casesRepo := &MockRepository{caseType: "germline"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"alignment":[{"sequencing_experiment_id":1,"patient_id":1,"family_role":"proband","sample_id":"sample_123","histology_code":"","sex":"male","type":"alignment","format":"cram","url":"presigned.s3://example.com/file.cram","urlExpireAt":1234567890,"indexURL":"presigned.s3://example.com/file.crai","indexURLExpireAt":1234567890,"name":"Reads: sample_123 proband"}]}`, w.Body.String())
}

func Test_IGVGetHandler_somatic(t *testing.T) {
	igvRepo := &MockIGVRepository{
		igvTracks: []types.IGVTrack{{
			SequencingExperimentId: 1,
			SampleId:               "sample_123",
			HistologyCode:          "tumoral",
			PatientId:              1,
			FamilyRole:             "proband",
			SexCode:                "female",
			DataTypeCode:           "alignment",
			FormatCode:             "cram",
			URL:                    "s3://example.com/file.cram",
		}, {
			SequencingExperimentId: 1,
			SampleId:               "sample_123",
			HistologyCode:          "tumoral",
			PatientId:              1,
			FamilyRole:             "proband",
			SexCode:                "female",
			DataTypeCode:           "alignment",
			FormatCode:             "crai",
			URL:                    "s3://example.com/file.crai",
		}},
	}
	casesRepo := &MockRepository{caseType: "somatic"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{"alignment":[{"sequencing_experiment_id":1,"patient_id":1,"family_role":"proband","sample_id":"sample_123","histology_code":"tumoral","sex":"female","type":"alignment","format":"cram","url":"presigned.s3://example.com/file.cram","urlExpireAt":1234567890,"indexURL":"presigned.s3://example.com/file.crai","indexURLExpireAt":1234567890,"name":"Reads: sample_123 tumor"}]}`, w.Body.String())
}

func igvProbandCramTracks() []types.IGVTrack {
	return []types.IGVTrack{{
		SequencingExperimentId: 1,
		SampleId:               "sample_123",
		PatientId:              1,
		FamilyRole:             "proband",
		SexCode:                "male",
		DataTypeCode:           "alignment",
		FormatCode:             "cram",
		URL:                    "s3://example.com/file.cram",
	}, {
		SequencingExperimentId: 1,
		SampleId:               "sample_123",
		PatientId:              1,
		FamilyRole:             "proband",
		SexCode:                "male",
		DataTypeCode:           "alignment",
		FormatCode:             "crai",
		URL:                    "s3://example.com/file.crai",
	}}
}

func Test_IGVGetHandler_caseFileTracks(t *testing.T) {
	igvRepo := &MockIGVRepository{
		igvTracks: append(igvProbandCramTracks(), types.IGVTrack{
			SequencingExperimentId: 1,
			SampleId:               "sample_123",
			PatientId:              1,
			FamilyRole:             "proband",
			SexCode:                "male",
			DataTypeCode:           "igv",
			FormatCode:             "bed",
			DocumentName:           "sample_123.roh.bed",
			URL:                    "s3://example.com/sample_123.roh.bed",
		}),
	}
	casesRepo := &MockRepository{caseType: "germline"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.JSONEq(t, `{
		"alignment":[{"sequencing_experiment_id":1,"patient_id":1,"family_role":"proband","sample_id":"sample_123","histology_code":"","sex":"male","type":"alignment","format":"cram","url":"presigned.s3://example.com/file.cram","urlExpireAt":1234567890,"indexURL":"presigned.s3://example.com/file.crai","indexURLExpireAt":1234567890,"name":"Reads: sample_123 proband"}],
		"roh":[{"sequencing_experiment_id":1,"patient_id":1,"family_role":"proband","sample_id":"sample_123","histology_code":"","sex":"male","type":"igv","format":"bed","url":"presigned.s3://example.com/sample_123.roh.bed","urlExpireAt":1234567890,"indexURL":"","indexURLExpireAt":0,"name":"ROH: sample_123 proband"}]
	}`, w.Body.String())
}

func Test_IGVPublicTracksHandler_presignsEveryTrack(t *testing.T) {
	router := gin.Default()
	router.GET("/:tenant/igv/public_tracks", GetIGVPublicTracksHandler(testutils.NewMockS3PreSigner(), "s3://tracks/igv/"))

	req, _ := http.NewRequest("GET", "/radiant/igv/public_tracks", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	require.Equal(t, http.StatusOK, w.Code)
	var actual map[string]types.IGVPublicTrack
	require.NoError(t, json.Unmarshal(w.Body.Bytes(), &actual))
	assert.Len(t, actual, 11)
	assert.Equal(t, types.IGVPublicTrack{
		URL:              "presigned.s3://tracks/igv/clinvar.vcf.gz",
		URLExpireAt:      1234567890,
		IndexURL:         "presigned.s3://tracks/igv/clinvar.vcf.gz.tbi",
		IndexURLExpireAt: 1234567890,
	}, actual["clinvar"])
}

func Test_IGVPublicTracksHandler_invalidPrefixReturns500(t *testing.T) {
	router := gin.Default()
	router.GET("/:tenant/igv/public_tracks", GetIGVPublicTracksHandler(testutils.NewMockS3PreSigner(), "https://tracks/igv/"))

	req, _ := http.NewRequest("GET", "/radiant/igv/public_tracks", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func Test_IGVGetHandler_noRowsReturns404(t *testing.T) {
	igvRepo := &MockIGVRepository{}
	casesRepo := &MockRepository{caseType: "germline"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func Test_IGVGetHandler_alignmentWithoutIndexReturns404(t *testing.T) {
	igvRepo := &MockIGVRepository{
		igvTracks: []types.IGVTrack{
			{SequencingExperimentId: 1, SampleId: "sample_123", FamilyRole: "proband", DataTypeCode: "alignment", FormatCode: "cram", URL: "s3://example.com/file.cram"},
		},
	}
	casesRepo := &MockRepository{caseType: "germline"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func Test_IGVGetHandler_onlyUnusableFilesReturns404(t *testing.T) {
	igvRepo := &MockIGVRepository{
		igvTracks: []types.IGVTrack{
			{SequencingExperimentId: 1, SampleId: "sample_123", FamilyRole: "proband", DataTypeCode: "igv", FormatCode: "bw", DocumentName: "sample_123.coverage.bw", URL: "s3://example.com/sample_123.coverage.bw"},
			{SequencingExperimentId: 1, SampleId: "sample_123", FamilyRole: "proband", DataTypeCode: "igv", FormatCode: "bed", DocumentName: "sample_123_targets.bed", URL: "s3://example.com/sample_123_targets.bed"},
		},
	}
	casesRepo := &MockRepository{caseType: "germline"}

	router := gin.Default()
	router.GET("/:tenant/igv/:case_id", GetIGVHandler(igvRepo, casesRepo, testutils.NewMockS3PreSigner()))

	req, _ := http.NewRequest("GET", "/radiant/igv/1", bytes.NewBuffer([]byte("{}")))
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}
