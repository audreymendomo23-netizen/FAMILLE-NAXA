const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const tables=['schools','parent_grants','years','catalogue','ledger','delivery_attempts','source_revisions','photo_bytes'];
// Internal, read-only preflight. An authorized audit pool is required; no user identifiers returned.
// A passing database preflight alone is deliberately NOT a go-live authorization.
export async function inspectBookReadiness({pool,schoolIds}={}){
 if(typeof pool?.connect!=='function'||!Array.isArray(schoolIds)||!schoolIds.length||schoolIds.length>20||!schoolIds.every(uuid)||new Set(schoolIds).size!==schoolIds.length)throw Error('READINESS_SCOPE');
 const db=await pool.connect();let broken=false;
 try{
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const checks={};
  const app=(await db.query("SELECT id,status FROM famille_core.applications WHERE code='campus237'")).rows;
  checks.applicationActive=app.length===1&&app[0].status==='active';
  checks.locationRoles=app.length===1&&(await db.query("SELECT count(*)::int AS n FROM famille_core.role_catalog WHERE app_id=$1 AND role_code IN ('parent','director') AND scope_type='location' AND is_system AND NOT can_read_transaction_details AND NOT can_write_transactions AND NOT can_read_financial_aggregates AND NOT can_manage_billing AND NOT is_platform_admin AND NOT is_commercial AND NOT is_partner",[app[0].id])).rows[0].n===2;
  const rel=(await db.query("SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relname=ANY($1::text[]) AND c.relkind='r'",[tables])).rows;
  checks.privateTables=rel.length===tables.length&&rel.every(r=>r.relrowsecurity&&r.relforcerowsecurity);
  const roles=(await db.query("SELECT rolname,rolcanlogin,rolbypassrls,rolsuper,rolcreaterole,rolcreatedb,rolreplication FROM pg_roles WHERE rolname IN ('campus_books_source','campus_books_runtime')")).rows;
  checks.restrictedRoles=roles.length===2&&roles.every(r=>!r.rolcanlogin&&!r.rolbypassrls&&!r.rolsuper&&!r.rolcreaterole&&!r.rolcreatedb&&!r.rolreplication);
  const exposed=(await db.query("SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') AND EXISTS(SELECT 1 FROM pg_namespace n WHERE n.nspname='campus_books_candidate' AND has_schema_privilege(pg_roles.oid,n.oid,'USAGE'))")).rows;
  checks.noBrowserSchemaGrant=exposed.length===0;
  checks.noApiInheritedAccess=false;
  checks.sourceRuntimeSeparated=false;
  if(checks.privateTables&&checks.restrictedRoles){
   const api=(await db.query("SELECT r.rolname FROM pg_roles r WHERE r.rolname IN ('anon','authenticated','service_role') AND (has_schema_privilege(r.oid,'campus_books_candidate','USAGE') OR has_function_privilege(r.oid,'campus_books_candidate.in_scope(uuid)','EXECUTE') OR EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relkind='r' AND has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) OR pg_has_role(r.oid,'campus_books_runtime','MEMBER') OR pg_has_role(r.oid,'campus_books_source','MEMBER'))")).rows;
   checks.noApiInheritedAccess=api.length===0;
   const separation=(await db.query("SELECT NOT pg_has_role('campus_books_runtime','campus_books_source','MEMBER') AND NOT pg_has_role('campus_books_source','campus_books_runtime','MEMBER') AND NOT has_table_privilege('campus_books_source','campus_books_candidate.ledger','SELECT,INSERT,UPDATE,DELETE') AND NOT has_table_privilege('campus_books_source','campus_books_candidate.photo_bytes','SELECT,INSERT,UPDATE,DELETE') AND NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='campus_books_candidate' AND c.relname IN ('schools','parent_grants','years','catalogue','source_revisions') AND has_table_privilege('campus_books_runtime',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE')) AS ok")).rows[0];
   checks.sourceRuntimeSeparated=separation?.ok===true;
  }
  checks.sourcesPresent=false;
  if(checks.privateTables&&checks.applicationActive){
   const rows=(await db.query("SELECT s.school_id FROM campus_books_candidate.schools s JOIN campus_books_candidate.source_revisions r USING(school_id) JOIN famille_core.locations l ON l.id=s.school_id AND l.organization_id=s.organization_id AND l.status='active' AND l.deleted_at IS NULL JOIN famille_core.organization_apps oa ON oa.organization_id=l.organization_id AND oa.app_id=$2 AND oa.status='active' WHERE s.school_id=ANY($1::uuid[]) AND EXISTS(SELECT 1 FROM campus_books_candidate.parent_grants p WHERE p.school_id=s.school_id AND p.active AND p.adult_verified AND p.expires_at>clock_timestamp()) AND EXISTS(SELECT 1 FROM campus_books_candidate.catalogue c JOIN campus_books_candidate.years y USING(school_id,year_id) WHERE c.school_id=s.school_id AND c.approved AND y.approved)",[schoolIds,app[0].id])).rows;
   checks.sourcesPresent=new Set(rows.map(r=>r.school_id)).size===schoolIds.length;
  }
  await db.query('COMMIT');return {status:Object.values(checks).every(Boolean)?'database_ready':'blocked',checks,goLiveAuthorized:false,unverified:['hosted_authentication','native_end_to_end','transport_and_cron','backup_restore','field_validation','production_approval']};
 }catch(e){try{await db.query('ROLLBACK')}catch{broken=true;db.release(e)}throw e}finally{if(!broken)db.release()}
}
