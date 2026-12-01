INSERT INTO panel(code, name, name_en, name_fr, type_code, tenant_code)
VALUES ('EPILEP', 'Epilepsy', 'Epilepsy', 'Épilepsie', 'physical', 'radiant'),
       ('HEART', 'Heart diseases', 'Heart diseases', NULL, 'physical', 'radiant'),
       ('ONCO', 'Oncology', 'Oncology', NULL, 'uploaded', 'radiant');

UPDATE analysis_catalog SET panel_id = (select id from panel where code = 'EPILEP') WHERE code = 'WGA';
UPDATE analysis_catalog SET panel_id = (select id from panel where code = 'HEART') WHERE code = 'IDGD';
UPDATE analysis_catalog SET name_fr = 'Analyse du génome entier' WHERE code = 'WGA';
