-- Ephemeral CI database only. Never grant this role to clients.
CREATE ROLE duo_partner_lab NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA duo_partner_candidate TO duo_partner_lab;
GRANT SELECT,INSERT ON ALL TABLES IN SCHEMA duo_partner_candidate TO duo_partner_lab;
