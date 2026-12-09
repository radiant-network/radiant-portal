package types

// GnomadLegacyViewName is the ETL's view of gnomad_joint, kept for readers of the table's former name.
const GnomadLegacyViewName = "gnomad_genomes_v3"

var GnomadJointTable = Table{
	Name:  "gnomad_joint",
	Alias: "gnomad",
}
