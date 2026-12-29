create table mondo_term
(
    id varchar(2000)  NOT NULL,
    name  varchar(2000) NOT NULL,
    term varchar(2000) NOT NULL,
    parents array<varchar(16)> NULL
);