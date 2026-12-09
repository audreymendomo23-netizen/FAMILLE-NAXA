-- DISPOSABLE CI DATABASE ONLY. Never apply to hosted production.
BEGIN;
CREATE ROLE duo_business_ci NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA duo_business_candidate TO duo_business_ci;
GRANT SELECT,UPDATE ON duo_business_candidate.records TO duo_business_ci;
GRANT SELECT ON duo_business_candidate.intents TO duo_business_ci;
GRANT SELECT,INSERT ON duo_business_candidate.commits,duo_business_candidate.effects,duo_business_candidate.payment_refs TO duo_business_ci;
CREATE POLICY lab_read ON duo_business_candidate.records FOR SELECT TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_read ON duo_business_candidate.intents FOR SELECT TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_read ON duo_business_candidate.commits FOR SELECT TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_read ON duo_business_candidate.effects FOR SELECT TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_read ON duo_business_candidate.payment_refs FOR SELECT TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_update ON duo_business_candidate.records FOR UPDATE TO duo_business_ci USING (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true)) WITH CHECK (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_insert ON duo_business_candidate.commits FOR INSERT TO duo_business_ci WITH CHECK (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_insert ON duo_business_candidate.effects FOR INSERT TO duo_business_ci WITH CHECK (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
CREATE POLICY lab_insert ON duo_business_candidate.payment_refs FOR INSERT TO duo_business_ci WITH CHECK (app_id=current_setting('duo.business.app',true) AND organization_id::text=current_setting('duo.business.org',true) AND site_id::text=current_setting('duo.business.site',true));
COMMIT;
