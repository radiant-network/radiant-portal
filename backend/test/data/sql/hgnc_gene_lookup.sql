CREATE TABLE `hgnc_gene_lookup` (
    `id_type` varchar(16) NOT NULL COMMENT "ensembl, entrez, symbol or hgnc",
    `id` varchar(128) NOT NULL COMMENT "",
    `hgnc_id` varchar(32) NOT NULL COMMENT "",
    `symbol` varchar(128) NULL COMMENT "",
    `matched_by` varchar(16) NOT NULL COMMENT "current, previous or alias"
) ENGINE=OLAP
PRIMARY KEY(`id_type`, `id`)
DISTRIBUTED BY HASH(`id_type`, `id`) BUCKETS 1;
