-- DRAFT ONLY. No activation, membership creation, role assignment, user creation or grant.
-- Run on an isolated clone of the family identity schema before any controlled promotion.
BEGIN;
DO $$
DECLARE app uuid;
BEGIN
 SELECT id INTO STRICT app FROM famille_core.applications WHERE code='campus237' AND status='planned';
 INSERT INTO famille_core.role_catalog(app_id,role_code,display_name,scope_type,is_system)
 VALUES(app,'parent','Parent vérifié','location',true),(app,'director','Direction établissement','location',true)
 ON CONFLICT(app_id,role_code) DO NOTHING;
 IF (SELECT count(*) FROM famille_core.role_catalog WHERE app_id=app AND role_code IN ('parent','director') AND scope_type='location' AND is_system AND NOT can_read_transaction_details AND NOT can_write_transactions AND NOT can_read_financial_aggregates AND NOT can_manage_billing AND NOT is_platform_admin AND NOT is_commercial AND NOT is_partner)<>2 THEN
  RAISE EXCEPTION 'CAMPUS_BOOKS_ROLE_CONFLICT';
 END IF;
END $$;
COMMIT;
