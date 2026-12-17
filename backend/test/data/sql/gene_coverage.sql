CREATE TABLE gene_coverage
(
    part             INT,
    seq_id           INT,
    task_id          INT,
    symbol           VARCHAR(200),
    chromosome       VARCHAR(10),
    gene             VARCHAR(200),
    ensembl_gene_id  VARCHAR(128),
    size             INT,
    average_coverage DOUBLE,
    coverage_5x      FLOAT,
    coverage_15x     FLOAT,
    coverage_30x     FLOAT,
    coverage_50x     FLOAT,
    coverage_100x    FLOAT,
    coverage_200x    FLOAT,
    coverage_300x    FLOAT,
    coverage_400x    FLOAT,
    coverage_500x    FLOAT,
    coverage_1000x   FLOAT
)
ENGINE = OLAP
DUPLICATE KEY(`part`, `seq_id`, `task_id`, `symbol`, `chromosome`)
PARTITION BY (`part`)
DISTRIBUTED BY HASH(`seq_id`)
BUCKETS 10;
