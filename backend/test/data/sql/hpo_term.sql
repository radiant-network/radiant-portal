create table hpo_term
(
    id varchar(2000)  NOT NULL,
    name  varchar(2000) NOT NULL,
    name_en varchar(2000) NULL,
    name_fr varchar(2000) NULL,
    term varchar(2000) NOT NULL,
    parents array<varchar(16)> NULL
);