package server

import (
	"context"
	"fmt"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/radiant-network/radiant-api/internal/repository/starrocks"
	"github.com/radiant-network/radiant-api/internal/types"
	"github.com/radiant-network/radiant-api/internal/utils"
)

type igvReader interface {
	GetIGV(ctx context.Context, caseID int) ([]types.IGVTrack, error)
}

type caseTypeReader interface {
	GetCaseType(ctx context.Context, caseID int) (string, error)
}

// GetIGVHandler
// @Summary Get IGV
// @Id getIGV
// @Description Get IGV tracks for a case: its alignment, CNV, Seg, BAF, ROH and capture targets files,
// @Description and the public reference tracks, all presigned
// @Tags igv
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Param case_id path string true "Case ID"
// @Produce json
// @Success 200 {object} types.IGVTracks
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 404 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/igv/{case_id} [get]
func GetIGVHandler(igvRepo igvReader, casesRepo caseTypeReader, presigner utils.PreSigner, publicTracksPrefix string) gin.HandlerFunc {
	if presigner == nil {
		presigner = utils.NewS3PreSigner()
	}

	return func(c *gin.Context) {
		caseID, err := strconv.Atoi(c.Param("case_id"))
		if err != nil {
			HandleError(c, err)
			return
		}

		caseType, err := casesRepo.GetCaseType(c.Request.Context(), caseID)
		if err != nil {
			HandleError(c, err)
			return
		}

		internalIgvTracks, err := igvRepo.GetIGV(c.Request.Context(), caseID)
		if err != nil {
			HandleError(c, err)
			return
		}

		if !starrocks.HasIgvTracks(internalIgvTracks) {
			HandleNotFoundError(c, "case_id")
			return
		}

		var igvEnrichedTracks *types.IGVTracks
		switch caseType {
		case "germline":
			igvEnrichedTracks, err = starrocks.PrepareGermlineIgvTracks(internalIgvTracks, presigner)
		case "somatic":
			igvEnrichedTracks, err = starrocks.PrepareSomaticIgvTracks(internalIgvTracks, presigner)
		default:
			HandleError(c, fmt.Errorf("unsupported case type: %s", caseType))
			return
		}
		if err != nil {
			HandleError(c, err)
			return
		}

		igvEnrichedTracks.PublicTracks, err = utils.PrepareIGVPublicTracks(publicTracksPrefix, presigner)
		if err != nil {
			HandleError(c, err)
			return
		}

		c.JSON(http.StatusOK, igvEnrichedTracks)
	}
}

// GetIGVPublicTracksHandler
// @Summary Get IGV public tracks
// @Id getIGVPublicTracks
// @Description Get the public reference tracks of IGV (ClinVar, DGV, ...), presigned and keyed by file id.
// @Description Empty when no public tracks prefix is configured.
// @Tags igv
// @Security bearerauth
// @Param tenant path string true "Tenant code"
// @Produce json
// @Success 200 {object} map[string]types.IGVPublicTrack
// @Failure 401 {object} types.ApiError
// @Failure 403 {object} types.ApiError
// @Failure 500 {object} types.ApiError
// @Header 500 {string} X-Correlation-ID "Unique id correlating this error with the server-side log entry"
// @Router /{tenant}/igv/public_tracks [get]
func GetIGVPublicTracksHandler(presigner utils.PreSigner, publicTracksPrefix string) gin.HandlerFunc {
	if presigner == nil {
		presigner = utils.NewS3PreSigner()
	}

	return func(c *gin.Context) {
		tracks, err := utils.PrepareIGVPublicTracks(publicTracksPrefix, presigner)
		if err != nil {
			HandleError(c, err)
			return
		}
		c.JSON(http.StatusOK, tracks)
	}
}
