-- TEST ONLY: exact fixed RPC v6 definitions read from PostgreSQL catalog; no data or credentials.

begin;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r001(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select discovery_at,tour_at from bootik.bk_onboarding where organization_id=$1 and app_id=$2 and user_id=$3) r
$function$;

alter function bootik_rpc_private.bk_r001(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r001(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r001(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r001(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r001($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r001(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r001(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r001(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r002(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select document_kind,version,sha256 from bootik.bk_legal_acceptances where organization_id=$1 and app_id=$2 and user_id=$3) r
$function$;

alter function bootik_rpc_private.bk_r002(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r002(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r002(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r002(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r002($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r002(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r002(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r002(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r003(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select l.id,l.display_name as name from bootik.bk_member_sites ms join bootik.bk_locations l on l.id=ms.location_id and l.organization_id=ms.organization_id and l.app_id=ms.app_id where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=$3 and (ms.valid_from is null or ms.valid_from<=now()) and (ms.valid_until is null or ms.valid_until>now()) order by l.id) r
$function$;

alter function bootik_rpc_private.bk_r003(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r003(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r003(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r003(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r003($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r003(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r003(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r003(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r004(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('server_now',to_jsonb(r."server_now"::text),'assignment_end',to_jsonb(r."assignment_end"::text))),'[]'::jsonb) from (select bootik.bk_scope_stamp($1,$2,$3) as scope_stamp,(extract(epoch from clock_timestamp())*1000)::bigint as server_now,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes,(select (extract(epoch from min(valid_until))*1000)::bigint from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and (valid_from is null or valid_from<=now()) and valid_until>now()) as assignment_end) r
$function$;

alter function bootik_rpc_private.bk_r004(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r004(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r004(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r004(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r004($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r004(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r004(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r004(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r005(p1 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select s.organization_id,s.app_id,s.user_id,m.role,s.expires_at,s.device_session_id,coalesce(pc.requires_change,false) as requires_change from bootik.bk_sessions s join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where s.token_hash=$1 and s.revoked_at is null and s.expires_at>now() and m.active) r
$function$;

alter function bootik_rpc_private.bk_r005(text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r005(text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r005(text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r005(p1 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r005($1) $function$;

alter function public.bootik_rpc_bk_r005(text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r005(text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r005(text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r006(p1 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin insert into bootik.bk_recovery_requests(identifier) values($1); return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r006(text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r006(text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r006(text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r006(p1 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r006($1) $function$;

alter function public.bootik_rpc_bk_r006(text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r006(text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r006(text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r007(p1 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('version',to_jsonb(r."version"::text))),'[]'::jsonb) from (select c.*,m.role,coalesce(pc.version,0) as version,coalesce(pc.requires_change,false) as requires_change from bootik.bk_credentials c join bootik.bk_members m using(organization_id,app_id,user_id) left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.identifier=$1 and m.active) r
$function$;

alter function bootik_rpc_private.bk_r007(text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r007(text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r007(text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r007(p1 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r007($1) $function$;

alter function public.bootik_rpc_bk_r007(text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r007(text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r007(text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r008(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 text, p6 bigint, p7 uuid, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select * from bootik.bk_issue_session($1,$2,$3,$4,$5,$6,$7,$8)) r
$function$;

alter function bootik_rpc_private.bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r008(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 text, p6 bigint, p7 uuid, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r008($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r008(uuid, uuid, uuid, text, text, bigint, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r009(p1 text, p2 text, p3 text, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
with changed as (update bootik.bk_sessions s set token_hash=$1,expires_at=now()+interval '15 minutes',refresh_hash=$2 from bootik.bk_members m where s.refresh_hash=$3 and s.installation_id=$4 and s.revoked_at is null and s.refresh_expires_at>now() and m.organization_id=s.organization_id and m.app_id=s.app_id and m.user_id=s.user_id and m.active and not exists(select 1 from bootik.bk_password_controls pc where pc.organization_id=s.organization_id and pc.app_id=s.app_id and pc.user_id=s.user_id and pc.requires_change) returning s.organization_id,s.app_id,s.user_id,s.expires_at,s.device_session_id,m.role) select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from changed r
$function$;

alter function bootik_rpc_private.bk_r009(text, text, text, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r009(text, text, text, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r009(text, text, text, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r009(p1 text, p2 text, p3 text, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r009($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r009(text, text, text, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r009(text, text, text, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r009(text, text, text, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r010(p1 text, p2 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin update bootik.bk_sessions set revoked_at=now() where revoked_at is null and (token_hash=$1 or refresh_hash=$2); return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r010(text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r010(text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r010(text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r010(p1 text, p2 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r010($1,$2) $function$;

alter function public.bootik_rpc_bk_r010(text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r010(text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r010(text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r011(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('version',to_jsonb(r."version"::text))),'[]'::jsonb) from (select c.salt_hex,c.verifier_hex,coalesce(pc.version,0) as version from bootik.bk_credentials c left join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id=$3) r
$function$;

alter function bootik_rpc_private.bk_r011(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r011(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r011(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r011(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r011($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r011(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r011(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r011(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r012(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 bigint, p6 text, p7 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_change_password($1,$2,$3,$4,$5,$6,$7) as changed) r
$function$;

alter function bootik_rpc_private.bk_r012(uuid, uuid, uuid, text, bigint, text, text) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r012(uuid, uuid, uuid, text, bigint, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r012(uuid, uuid, uuid, text, bigint, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r012(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 bigint, p6 text, p7 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r012($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r012(uuid, uuid, uuid, text, bigint, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r012(uuid, uuid, uuid, text, bigint, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r012(uuid, uuid, uuid, text, bigint, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r013(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 text, p6 text, p7 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin insert into bootik.bk_legal_acceptances(organization_id,app_id,user_id,document_kind,version,sha256,locale) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing; return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r013(uuid, uuid, uuid, text, text, text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r013(uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r013(uuid, uuid, uuid, text, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r013(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 text, p6 text, p7 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r013($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r013(uuid, uuid, uuid, text, text, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r013(uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r013(uuid, uuid, uuid, text, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r014(p1 uuid, p2 uuid, p3 uuid, p4 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin perform bootik.bk_onboarding_step($1,$2,$3,$4); return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r014(uuid, uuid, uuid, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r014(uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r014(uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r014(p1 uuid, p2 uuid, p3 uuid, p4 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r014($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r014(uuid, uuid, uuid, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r014(uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r014(uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r015(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin perform bootik.bk_assert_scope($1,$2,$3,$4); return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r015(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r015(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r015(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r015(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r015($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r015(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r015(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r015(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r016(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_bind_device_site($1,$2,$3,$4,$5)) r
$function$;

alter function bootik_rpc_private.bk_r016(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r016(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r016(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r016(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r016($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r016(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r016(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r016(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r017(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_permits_operation($1,$2,$3,$4,$5::jsonb) as allowed) r
$function$;

alter function bootik_rpc_private.bk_r017(uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r017(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r017(uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r017(p1 uuid, p2 uuid, p3 uuid, p4 text, p5 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r017($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r017(uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r017(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r017(uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r018(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_resource_gate($1,$2,$3,$4,$5,$6::jsonb) as allowed) r
$function$;

alter function bootik_rpc_private.bk_r018(uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r018(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r018(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r018(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r018($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r018(uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r018(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r018(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r019(p1 uuid, p2 uuid, p3 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_has_entitlement($1,$2,$3) as active,bootik.bk_effective_plan($1,$2,$3) as plan,bootik.bk_has_capability($1,$2,$3,'consolidation') as consolidation,bootik.bk_has_capability($1,$2,$3,'automated_reorder') as automated_reorder,'BOOTIK-V1.1-20261126' as matrix_version,(select jsonb_object_agg(k,bootik.bk_has_capability($1,$2,$3,k)) from unnest(array['sales','stock','purchases','crm','finance','delivery','profile','exports','audit','security','ai_basic','consolidation','advanced_delegation','advanced_forecast','automated_reorder','advanced_analytics']) k) as capabilities) r
$function$;

alter function bootik_rpc_private.bk_r019(uuid, uuid, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r019(uuid, uuid, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r019(uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r019(p1 uuid, p2 uuid, p3 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r019($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r019(uuid, uuid, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r019(uuid, uuid, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r019(uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r020(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_attendance_state($1,$2,$3,$4,$5,$6) as data) r
$function$;

alter function bootik_rpc_private.bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r020(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r020($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) owner to postgres;

revoke all on function public.bootik_rpc_bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r020(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r021(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_attendance_record($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r021(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r021($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r021(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r022(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_staff_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r022(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r022(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r022(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r022(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r022($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r022(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r022(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r022(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r023(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_staff_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r023(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r023($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r023(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r024(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_loyalty_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r024(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r024(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r024(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r024(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r024($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r024(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r024(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r024(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r025(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_loyalty_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r025(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r025($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r025(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r026(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_assert_business_scope($1,$2,$3,$4,$5,'partners')) r
$function$;

alter function bootik_rpc_private.bk_r026(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r026(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r026(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r026(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r026($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r026(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r026(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r026(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r027(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and id=$4) r
$function$;

alter function bootik_rpc_private.bk_r027(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r027(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r027(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r027(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r027($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r027(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r027(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r027(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r028(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('purchase_count',to_jsonb(r."purchase_count"::text))),'[]'::jsonb) from (with sales as (select c.id,c.created_at,c.total_fcfa,c.cash_fcfa,c.noncash_fcfa,c.credit_fcfa,c.receipt_snapshot->>'number' as number from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$3 and r.activity_id=$4 and c.customer_id=$5), recent as (select * from sales order by created_at desc,id limit 100) select count(*) as purchase_count,coalesce(sum(total_fcfa),0)::text as total_fcfa,coalesce(sum(cash_fcfa),0)::text as cash_fcfa,coalesce(sum(noncash_fcfa),0)::text as noncash_declared_fcfa,coalesce(sum(credit_fcfa),0)::text as original_credit_fcfa,case when count(*)>0 then round(sum(total_fcfa)::numeric/count(*))::text end as average_basket_fcfa,coalesce((select jsonb_agg(jsonb_build_object('id',id,'created_at',created_at,'number',number,'total_fcfa',total_fcfa::text,'cash_fcfa',cash_fcfa::text,'noncash_declared_fcfa',noncash_fcfa::text,'original_credit_fcfa',credit_fcfa::text) order by created_at desc,id) from recent),'[]'::jsonb) as items from sales) r
$function$;

alter function bootik_rpc_private.bk_r028(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r028(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r028(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r028(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r028($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r028(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r028(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r028(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r029(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_crm_profiles($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r029(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r029(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r029(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r029(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r029($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r029(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r029(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r029(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r030(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_crm_profile_save($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r030(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r030($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r030(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r031(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_return_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r031(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r031(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r031(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r031(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r031($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r031(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r031(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r031(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r032(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_return_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r032(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r032($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r032(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r033(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_credit_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r033(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r033(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r033(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r033(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r033($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r033(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r033(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r033(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r034(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_credit_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r034(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r034($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r034(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r035(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid[], p7 integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_finance_state($1,$2,$3,$4,$5,$6::uuid[],$7) as data) r
$function$;

alter function bootik_rpc_private.bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r035(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid[], p7 integer)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r035($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) owner to postgres;

revoke all on function public.bootik_rpc_bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r035(uuid, uuid, uuid, uuid, uuid, uuid[], integer) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r036(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_finance_account_create($1,$2,$3,$4,$5,$6,$7,$8,$9) as account_id) r
$function$;

alter function bootik_rpc_private.bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r036(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r036($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r036(uuid, uuid, uuid, uuid, uuid, uuid, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r037(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_finance_post($1,$2,$3,$4,$5,$6,$7::jsonb) as entry_id) r
$function$;

alter function bootik_rpc_private.bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r037(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r037($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r037(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r038(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_business_overview($1,$2,$3,$4,$5,$6) as data) r
$function$;

alter function bootik_rpc_private.bk_r038(uuid, uuid, uuid, uuid, uuid, integer) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r038(uuid, uuid, uuid, uuid, uuid, integer) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r038(uuid, uuid, uuid, uuid, uuid, integer) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r038(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 integer)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r038($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r038(uuid, uuid, uuid, uuid, uuid, integer) owner to postgres;

revoke all on function public.bootik_rpc_bk_r038(uuid, uuid, uuid, uuid, uuid, integer) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r038(uuid, uuid, uuid, uuid, uuid, integer) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r039(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_followup_list($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r039(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r039(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r039(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r039(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r039($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r039(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r039(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r039(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r040(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_followup_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r040(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r040($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r040(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r041(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select device_session_id,installation_id,platform,created_at,expires_at,refresh_expires_at,device_session_id=$4 as current from bootik.bk_sessions where organization_id=$1 and app_id=$2 and user_id=$3 and revoked_at is null and (expires_at>now() or refresh_expires_at>now()) order by created_at desc) r
$function$;

alter function bootik_rpc_private.bk_r041(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r041(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r041(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r041(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r041($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r041(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r041(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r041(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r042(p1 uuid, p2 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select coalesce((select max_member_sessions from bootik.bk_security_settings where organization_id=$1 and app_id=$2),2) as max_sessions,coalesce((select offline_minutes from bootik.bk_security_settings where organization_id=$1 and app_id=$2),15) as offline_minutes) r
$function$;

alter function bootik_rpc_private.bk_r042(uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r042(uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r042(uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r042(p1 uuid, p2 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r042($1,$2) $function$;

alter function public.bootik_rpc_bk_r042(uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r042(uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r042(uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r043(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select coalesce((select max_devices from bootik.bk_site_device_policy where organization_id=$1 and app_id=$2 and location_id=$3),2) as max_site_devices) r
$function$;

alter function bootik_rpc_private.bk_r043(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r043(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r043(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r043(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r043($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r043(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r043(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r043(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r044(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select not activity_restricted as allowed from bootik.bk_member_sites where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4) r
$function$;

alter function bootik_rpc_private.bk_r044(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r044(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r044(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r044(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r044($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r044(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r044(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r044(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r045(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select distinct on (ss.device_session_id) ss.device_session_id,ss.installation_id,ss.platform,ss.user_id,ss.created_at,ss.device_session_id=$4 as current from bootik.bk_device_site_bindings d join bootik.bk_sessions ss using(device_session_id) where d.organization_id=$1 and d.app_id=$2 and d.location_id=$3 and ss.revoked_at is null and (ss.expires_at>now() or ss.refresh_expires_at>now()) order by ss.device_session_id,ss.created_at desc) r
$function$;

alter function bootik_rpc_private.bk_r045(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r045(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r045(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r045(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r045($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r045(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r045(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r045(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r046(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select * from bootik.bk_notification_inbox($1,$2,$3,$4) limit 100) r
$function$;

alter function bootik_rpc_private.bk_r046(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r046(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r046(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r046(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r046($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r046(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r046(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r046(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r047(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select coalesce((select approval_enabled from bootik.bk_notification_preferences where organization_id=$1 and app_id=$2 and user_id=$3),true) as approval_enabled) r
$function$;

alter function bootik_rpc_private.bk_r047(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r047(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r047(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r047(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r047($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r047(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r047(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r047(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r048(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_notification_read($1,$2,$3,$4,$5) as read) r
$function$;

alter function bootik_rpc_private.bk_r048(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r048(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r048(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r048(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r048($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r048(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r048(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r048(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r049(p1 uuid, p2 uuid, p3 uuid, p4 boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
begin insert into bootik.bk_notification_preferences(organization_id,app_id,user_id,approval_enabled) values($1,$2,$3,$4) on conflict(organization_id,app_id,user_id) do update set approval_enabled=excluded.approval_enabled; return '[]'::jsonb; end
$function$;

alter function bootik_rpc_private.bk_r049(uuid, uuid, uuid, boolean) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r049(uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r049(uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r049(p1 uuid, p2 uuid, p3 uuid, p4 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r049($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r049(uuid, uuid, uuid, boolean) owner to postgres;

revoke all on function public.bootik_rpc_bk_r049(uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r049(uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r050(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select q.id,q.activity_id,q.kind,q.amount_fcfa,q.payload,q.created_at,case when q.kind='purchase-pay' and exists(select 1 from bootik.bk_supplier_payments p where p.id=q.id and p.actor=q.actor) then 'executed' when q.kind in ('cash-movement','cash-close') and exists(select 1 from bootik.bk_cash_operation_receipts p where p.id=q.id and p.actor=q.actor and p.organization_id=q.organization_id and p.app_id=q.app_id) then 'executed' else q.state end as state from bootik.bk_approval_requests q where q.organization_id=$1 and q.app_id=$2 and q.actor=$3 and q.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,q.activity_id) order by q.created_at desc limit 100) r
$function$;

alter function bootik_rpc_private.bk_r050(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r050(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r050(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r050(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r050($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r050(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r050(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r050(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r051(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select id,activity_id,kind,amount_fcfa,payload,state from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and actor=$3 and location_id=$4 and id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id)) r
$function$;

alter function bootik_rpc_private.bk_r051(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r051(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r051(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r051(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r051($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r051(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r051(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r051(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r052(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('threshold_fcfa',to_jsonb(r."threshold_fcfa"::text))),'[]'::jsonb) from (select activity_id,kind,threshold_fcfa from bootik.bk_approval_policies where organization_id=$1 and app_id=$2 and location_id=$3 order by activity_id,kind) r
$function$;

alter function bootik_rpc_private.bk_r052(uuid, uuid, uuid) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r052(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r052(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r052(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r052($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r052(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r052(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r052(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r053(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select id,activity_id,actor,kind,amount_fcfa,payload,state,created_at from bootik.bk_approval_requests where organization_id=$1 and app_id=$2 and location_id=$3 and state='pending' order by created_at limit 100) r
$function$;

alter function bootik_rpc_private.bk_r053(uuid, uuid, uuid) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r053(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r053(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r053(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r053($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r053(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r053(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r053(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r054(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_approval_admin($1,$2,$3,$4,$5,$6::jsonb) as result) r
$function$;

alter function bootik_rpc_private.bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r054(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r054($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r054(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r055(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,activity_id,code,label,'workstation' as kind from bootik.bk_workstations where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,label,'territory' from bootik.bk_territories where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,code,name,'register' from bootik.bk_registers where organization_id=$1 and app_id=$2 and location_id=$3 union all select id,activity_id,location_code,label,'storage' from bootik.bk_storage_locations where organization_id=$1 and app_id=$2 and location_id=$3 order by kind,label) r
$function$;

alter function bootik_rpc_private.bk_r055(uuid, uuid, uuid) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r055(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r055(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r055(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r055($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r055(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r055(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r055(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r056(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_resource_admin($1,$2,$3,$4,$5,$6::jsonb) as result) r
$function$;

alter function bootik_rpc_private.bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r056(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r056($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r056(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r057(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,display_name,function_code,activities,state,created_at,completed_at,member_id from bootik.bk_member_requests where organization_id=$1 and app_id=$2 and location_id=$4 and requested_by=$3 order by created_at desc limit 100) r
$function$;

alter function bootik_rpc_private.bk_r057(uuid, uuid, uuid, uuid) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r057(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r057(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r057(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r057($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r057(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r057(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r057(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r058(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 jsonb, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_request_member($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) as id) r
$function$;

alter function bootik_rpc_private.bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r058(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 jsonb, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r058($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r058(uuid, uuid, uuid, uuid, uuid, text, text, jsonb, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r059(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select q.id,q.created_at,c.identifier,c.user_id from bootik.bk_recovery_requests q join bootik.bk_credentials c on c.identifier=q.identifier join bootik.bk_members m using(organization_id,app_id,user_id) where c.organization_id=$1 and c.app_id=$2 and c.user_id<>$3 and m.active and m.role<>'promoteur' and q.processed_at is null and exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and ms.location_id=$4) and not exists(select 1 from bootik.bk_member_sites ms where ms.organization_id=$1 and ms.app_id=$2 and ms.user_id=c.user_id and not exists(select 1 from bootik.bk_member_sites mine where mine.organization_id=$1 and mine.app_id=$2 and mine.user_id=$3 and mine.location_id=ms.location_id and not mine.activity_restricted)) order by q.created_at desc limit 100) r
$function$;

alter function bootik_rpc_private.bk_r059(uuid, uuid, uuid, uuid) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r059(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r059(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r059(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r059($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r059(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r059(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r059(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r060(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_complete_recovery($1,$2,$3,$4,$5,$6,$7,$8,$9) as completed) r
$function$;

alter function bootik_rpc_private.bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r060(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 text, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r060($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r060(uuid, uuid, uuid, uuid, uuid, text, text, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r061(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,action,target,actor,site_id,created_at from bootik.bk_security_audit where organization_id=$1 and app_id=$2 and (site_id=$4 or (site_id is null and actor=$3)) order by created_at desc limit 200) r
$function$;

alter function bootik_rpc_private.bk_r061(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r061(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r061(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r061(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r061($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r061(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r061(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r061(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r062(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_admin_action($1,$2,$3,$4,$5,$6::jsonb) as result) r
$function$;

alter function bootik_rpc_private.bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_security_runtime;

revoke all on function bootik_rpc_private.bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r062(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r062($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r062(uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r063(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_start_trial($1,$2,$3,$4,$5,$6) as expires_at) r
$function$;

alter function bootik_rpc_private.bk_r063(uuid, uuid, uuid, uuid, text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r063(uuid, uuid, uuid, uuid, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r063(uuid, uuid, uuid, uuid, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r063(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r063($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r063(uuid, uuid, uuid, uuid, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r063(uuid, uuid, uuid, uuid, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r063(uuid, uuid, uuid, uuid, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r064(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 text, p7 integer, p8 text, p9 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_prepare_subscription($1,$2,$3,$4,$5,$6,$7,$8,$9) as id) r
$function$;

alter function bootik_rpc_private.bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r064(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 text, p7 integer, p8 text, p9 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r064($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r064(uuid, uuid, uuid, uuid, text, text, integer, text, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r065(p1 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state from bootik.bk_payment_intents where id=$1) r
$function$;

alter function bootik_rpc_private.bk_r065(uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r065(uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r065(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r065(p1 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r065($1) $function$;

alter function public.bootik_rpc_bk_r065(uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r065(uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r065(uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r066(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where organization_id=$1 and app_id=$2 and user_id=$3 and location_id=$4 and universe=$5 order by created_at desc limit 1) r
$function$;

alter function bootik_rpc_private.bk_r066(uuid, uuid, uuid, uuid, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r066(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r066(uuid, uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r066(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r066($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r066(uuid, uuid, uuid, uuid, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r066(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r066(uuid, uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r067(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('amount_fcfa',to_jsonb(r."amount_fcfa"::text))),'[]'::jsonb) from (select id,amount_fcfa,channel,destination,beneficiary,instructions,expires_at,state,paid_period_id from bootik.bk_payment_intents where id=$1 and organization_id=$2 and app_id=$3 and user_id=$4 and location_id=$5) r
$function$;

alter function bootik_rpc_private.bk_r067(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r067(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r067(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r067(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r067($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r067(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r067(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r067(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r068(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 bigint, p8 text, p9 timestamp with time zone, p10 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_submit_debit($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as accepted) r
$function$;

alter function bootik_rpc_private.bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r068(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 text, p7 bigint, p8 text, p9 timestamp with time zone, p10 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r068($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) $function$;

alter function public.bootik_rpc_bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r068(uuid, uuid, uuid, uuid, uuid, text, bigint, text, timestamp with time zone, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r069(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_request_support($1,$2,$3,$4,$5,$6) as request_id) r
$function$;

alter function bootik_rpc_private.bk_r069(uuid, uuid, uuid, uuid, text, boolean) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r069(uuid, uuid, uuid, uuid, text, boolean) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r069(uuid, uuid, uuid, uuid, text, boolean) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r069(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r069($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r069(uuid, uuid, uuid, uuid, text, boolean) owner to postgres;

revoke all on function public.bootik_rpc_bk_r069(uuid, uuid, uuid, uuid, text, boolean) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r069(uuid, uuid, uuid, uuid, text, boolean) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r070(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_support_state($1,$2,$3,$4) as data) r
$function$;

alter function bootik_rpc_private.bk_r070(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r070(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r070(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r070(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r070($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r070(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r070(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r070(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r071(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_support_message($1,$2,$3,$4,$5,$6,$7) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r071(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r071($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r071(uuid, uuid, uuid, uuid, uuid, uuid, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r072(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_wheel_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r072(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r072(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r072(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r072(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r072($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r072(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r072(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r072(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r073(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_wheel_draft($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r073(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r073($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r073(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r074(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_cancel_support($1,$2,$3,$4,$5) as cancelled) r
$function$;

alter function bootik_rpc_private.bk_r074(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r074(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r074(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r074(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r074($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r074(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r074(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r074(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r075(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 numeric, p9 text, p10 text, p11 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_record_stock_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as stock_event_id) r
$function$;

alter function bootik_rpc_private.bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r075(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 numeric, p9 text, p10 text, p11 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r075($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) $function$;

alter function public.bootik_rpc_bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) owner to postgres;

revoke all on function public.bootik_rpc_bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r075(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, text, text, bigint) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r076(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 numeric, p9 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_sell_item($1,$2,$3,$4,$5,$6,$7,$8,$9) as sale_group_id) r
$function$;

alter function bootik_rpc_private.bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r076(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 numeric, p9 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r076($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) owner to postgres;

revoke all on function public.bootik_rpc_bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r076(uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r077(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_setup_stock($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as setup_id) r
$function$;

alter function bootik_rpc_private.bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r077(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r077($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r077(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r078(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 numeric, p7 bigint, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_record_sale($1,$2,$3,$4,$5,$6,$7,$8) as sale_id) r
$function$;

alter function bootik_rpc_private.bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r078(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 numeric, p7 bigint, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r078($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r078(uuid, uuid, uuid, uuid, uuid, numeric, bigint, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r079(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select m.user_id,m.role,m.active,ms.activity_restricted,ms.valid_from,ms.valid_until,f.function_code,p.display_name from bootik.bk_members m join bootik.bk_member_sites ms using(organization_id,app_id,user_id) left join bootik.bk_member_functions f using(organization_id,app_id,user_id) left join bootik.bk_member_profiles p using(organization_id,app_id,user_id) where m.organization_id=$1 and m.app_id=$2 and ms.location_id=$3 order by m.role,m.user_id) r
$function$;

alter function bootik_rpc_private.bk_r079(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r079(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r079(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r079(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r079($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r079(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r079(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r079(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r080(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select a.id,a.display_name,a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) order by a.display_name) r
$function$;

alter function bootik_rpc_private.bk_r080(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r080(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r080(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r080(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r080($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r080(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r080(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r080(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r081(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_create_master($1,$2,$3,$4,$5,$6,$7,$8) as entity_id) r
$function$;

alter function bootik_rpc_private.bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r081(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r081($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r081(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r082(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as permitted) r
$function$;

alter function bootik_rpc_private.bk_r082(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r082(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r082(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r082(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r082($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r082(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r082(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r082(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r083(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,display_name,phone,email from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500) r
$function$;

alter function bootik_rpc_private.bk_r083(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r083(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r083(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r083(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r083($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r083(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r083(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r083(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r084(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,display_name,phone,whatsapp_phone,email,payment_terms from bootik.bk_suppliers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500) r
$function$;

alter function bootik_rpc_private.bk_r084(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r084(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r084(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r084(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r084($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r084(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r084(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r084(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r085(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select count(*)::text as sales_count,coalesce(sum(total_fcfa),0)::text as revenue_fcfa from bootik.bk_sales where organization_id=$1 and app_id=$2 and location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,activity_id) and created_at>=date_trunc('day',now() at time zone 'Africa/Douala') at time zone 'Africa/Douala' and created_at<=now()) r
$function$;

alter function bootik_rpc_private.bk_r085(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r085(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r085(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r085(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r085($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r085(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r085(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r085(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r086(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select a.profile_code,a.universe_code from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and al.location_id=$4 and a.id=$5 and a.status='active' and bootik.bk_can_access_activity($1,$2,$3,$4,a.id)) r
$function$;

alter function bootik_rpc_private.bk_r086(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r086(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r086(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r086(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r086($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r086(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r086(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r086(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r087(p1 uuid, p2 uuid, p3 uuid, p4 text[], p5 text[])
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select sku,barcode from bootik.bk_catalog_items where organization_id=$1 and app_id=$2 and activity_id=$3 and (sku=any($4::text[]) or barcode=any($5::text[]))) r
$function$;

alter function bootik_rpc_private.bk_r087(uuid, uuid, uuid, text[], text[]) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r087(uuid, uuid, uuid, text[], text[]) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r087(uuid, uuid, uuid, text[], text[]) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r087(p1 uuid, p2 uuid, p3 uuid, p4 text[], p5 text[])
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r087($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r087(uuid, uuid, uuid, text[], text[]) owner to postgres;

revoke all on function public.bootik_rpc_bk_r087(uuid, uuid, uuid, text[], text[]) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r087(uuid, uuid, uuid, text[], text[]) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r088(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_apply_stock_import($1,$2,$3,$4,$5,$6,$7::jsonb) as report) r
$function$;

alter function bootik_rpc_private.bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r088(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r088($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r088(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r089(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_count_batch($1,$2,$3,$4,$5,$6,$7,$8::jsonb) as batch_id) r
$function$;

alter function bootik_rpc_private.bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r089(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 text, p8 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r089($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r089(uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r090(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 numeric, p9 text, p10 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_ship_transfer($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as transfer_id) r
$function$;

alter function bootik_rpc_private.bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r090(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 numeric, p9 text, p10 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r090($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) $function$;

alter function public.bootik_rpc_bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r090(uuid, uuid, uuid, uuid, uuid, uuid, uuid, numeric, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r091(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 numeric, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_receive_transfer($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id) r
$function$;

alter function bootik_rpc_private.bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r091(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 numeric, p8 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r091($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r091(uuid, uuid, uuid, uuid, uuid, uuid, numeric, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r092(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('quantity',to_jsonb(r."quantity"::text),'received',to_jsonb(r."received"::text))),'[]'::jsonb) from (select t.id,t.source_site,t.destination_site,t.quantity,t.received,t.shipped_at,c.display_name,l1.display_name as source_name,l2.display_name as destination_name from bootik.bk_stock_transfers t join bootik.bk_catalog_items c on c.id=t.item_id join bootik.bk_locations l1 on l1.id=t.source_site join bootik.bk_locations l2 on l2.id=t.destination_site where t.organization_id=$1 and t.app_id=$2 and $4 in (t.source_site,t.destination_site) and bootik.bk_can_access_activity($1,$2,$3,$4,t.activity_id) order by t.shipped_at desc limit 200) r
$function$;

alter function bootik_rpc_private.bk_r092(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r092(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r092(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r092(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r092($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r092(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r092(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r092(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r093(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select exists(select 1 from bootik.bk_activities a join bootik.bk_activity_locations al on (al.activity_id,al.organization_id,al.app_id)=(a.id,a.organization_id,a.app_id) where a.organization_id=$1 and a.app_id=$2 and a.id=$5 and a.status='active' and al.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,a.id) and bootik.bk_resource_activity_access($1,$2,$3,$4,a.id) and bootik.bk_has_capability($1,$2,a.universe_code,'sales')) as allowed) r
$function$;

alter function bootik_rpc_private.bk_r093(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r093(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r093(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r093(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r093($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r093(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r093(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r093(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r094(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean, p7 integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select c.id,c.receipt_snapshot as receipt from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.actor=$3 or $6::boolean) and c.created_at>=now()-($7::integer*interval '1 day') and c.receipt_snapshot ? 'number' order by c.created_at desc,c.id limit 101) r
$function$;

alter function bootik_rpc_private.bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r094(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean, p7 integer)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r094($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) owner to postgres;

revoke all on function public.bootik_rpc_bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r094(uuid, uuid, uuid, uuid, uuid, boolean, integer) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r095(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_can_access_activity($1,$2,$3,$4,$5) and exists(select 1 from bootik.bk_activity_locations where organization_id=$1 and app_id=$2 and location_id=$4 and activity_id=$5) as allowed) r
$function$;

alter function bootik_rpc_private.bk_r095(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r095(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r095(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r095(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r095($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r095(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r095(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r095(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r096(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select r.id,r.code,r.name,exists(select 1 from bootik.bk_cash_sessions c where c.register_id=r.id and c.closed_at is null) as occupied from bootik.bk_registers r where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) order by r.code) r
$function$;

alter function bootik_rpc_private.bk_r096(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r096(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r096(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r096(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r096($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r096(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r096(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r096(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r097(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('counted_close_fcfa',to_jsonb(r."counted_close_fcfa"::text),'opening_float_fcfa',to_jsonb(r."opening_float_fcfa"::text),'expected_close_fcfa',to_jsonb(r."expected_close_fcfa"::text))),'[]'::jsonb) from (select c.id,c.register_id,r.name as register_name,c.opened_by=$3 as own,c.opening_float_fcfa,c.closed_at,c.expected_close_fcfa,c.counted_close_fcfa,(c.opening_float_fcfa+(select coalesce(sum(cash_fcfa),0) from bootik.bk_cash_checkouts where session_id=c.id)+(select coalesce(sum(case when kind='in' then amount_fcfa else -amount_fcfa end),0) from bootik.bk_cash_movements where session_id=c.id))::text as theoretical_fcfa from bootik.bk_cash_sessions c join bootik.bk_registers r on r.id=c.register_id where r.organization_id=$1 and r.app_id=$2 and r.location_id=$4 and r.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_activity_access($1,$2,$3,$4,r.activity_id) and bootik.bk_resource_allowed($1,$2,$3,$4,'register',r.id) and (c.opened_by=$3 or $6::boolean) order by c.opened_at desc limit 200) r
$function$;

alter function bootik_rpc_private.bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r097(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r097($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) owner to postgres;

revoke all on function public.bootik_rpc_bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r097(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r098(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select id,display_name from bootik.bk_customers where organization_id=$1 and app_id=$2 and activity_id=$3 and status='active' order by display_name,id limit 500) r
$function$;

alter function bootik_rpc_private.bk_r098(uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r098(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r098(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r098(p1 uuid, p2 uuid, p3 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r098($1,$2,$3) $function$;

alter function public.bootik_rpc_bk_r098(uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r098(uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r098(uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r099(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_approval_preflight($1,$2,$3,$4,$5,$6::jsonb) as state) r
$function$;

alter function bootik_rpc_private.bk_r099(uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r099(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r099(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r099(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r099($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r099(uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r099(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r099(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r100(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_cash_action($1,$2,$3,$4,$5,$6::jsonb) as receipt) r
$function$;

alter function bootik_rpc_private.bk_r100(uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r100(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r100(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r100(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 text, p6 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r100($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r100(uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r100(uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r100(uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r101(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 text, p9 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_purchase_group_create($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) as group_id) r
$function$;

alter function bootik_rpc_private.bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r101(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 text, p9 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r101($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r101(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r102(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_purchase_group_list($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r102(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r102(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r102(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r102(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r102($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r102(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r102(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r102(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r103(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 text, p9 numeric, p10 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_purchase_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as order_id) r
$function$;

alter function bootik_rpc_private.bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r103(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 uuid, p8 text, p9 numeric, p10 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r103($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) $function$;

alter function public.bootik_rpc_bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) owner to postgres;

revoke all on function public.bootik_rpc_bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r103(uuid, uuid, uuid, uuid, uuid, uuid, uuid, text, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r104(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 numeric, p8 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_purchase_receive($1,$2,$3,$4,$5,$6,$7,$8) as receipt_id) r
$function$;

alter function bootik_rpc_private.bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r104(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 numeric, p8 bigint)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r104($1,$2,$3,$4,$5,$6,$7,$8) $function$;

alter function public.bootik_rpc_bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) owner to postgres;

revoke all on function public.bootik_rpc_bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r104(uuid, uuid, uuid, uuid, uuid, uuid, numeric, bigint) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r105(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 bigint, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_purchase_pay($1,$2,$3,$4,$5,$6,$7,$8,$9) as payment_id) r
$function$;

alter function bootik_rpc_private.bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r105(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 bigint, p8 text, p9 text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r105($1,$2,$3,$4,$5,$6,$7,$8,$9) $function$;

alter function public.bootik_rpc_bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) owner to postgres;

revoke all on function public.bootik_rpc_bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r105(uuid, uuid, uuid, uuid, uuid, uuid, bigint, text, text) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r106(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('quantity',to_jsonb(r."quantity"::text),'payable_fcfa',to_jsonb(r."payable_fcfa"::text),'unit_cost_fcfa',to_jsonb(r."unit_cost_fcfa"::text),'paid_amount_fcfa',to_jsonb(r."paid_amount_fcfa"::text),'received_quantity',to_jsonb(r."received_quantity"::text),'received_amount_fcfa',to_jsonb(r."received_amount_fcfa"::text))),'[]'::jsonb) from (select o.id,o.reference,o.quantity,o.received_quantity,o.unit_cost_fcfa,o.received_amount_fcfa,o.paid_amount_fcfa,(o.received_amount_fcfa-o.paid_amount_fcfa) as payable_fcfa,case when o.quantity=o.received_quantity then 'received' when o.received_quantity>0 then 'partial' else 'ordered' end as state,c.display_name as item_name,s.display_name as supplier_name from bootik.bk_purchase_orders o join bootik.bk_inventory_balances b on b.id=o.balance_id join bootik.bk_catalog_items c on c.id=b.item_id join bootik.bk_suppliers s on s.id=o.supplier_id where o.organization_id=$1 and o.app_id=$2 and o.location_id=$4 and o.activity_id=$5 and bootik.bk_can_access_activity($1,$2,$3,$4,o.activity_id) order by o.created_at desc limit 201) r
$function$;

alter function bootik_rpc_private.bk_r106(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r106(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r106(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r106(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r106($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r106(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r106(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r106(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r107(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('target_quantity',to_jsonb(r."target_quantity"::text),'minimum_quantity',to_jsonb(r."minimum_quantity"::text))),'[]'::jsonb) from (select c.id as item_id,c.sku,c.display_name,a.display_name as activity_name,coalesce(sum(b.quantity_on_hand),0)::text as quantity_on_hand,coalesce(sum(case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end),0)::text as available,r.minimum_quantity,r.target_quantity,count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)::int as uncosted_balances,case when count(*) filter(where b.quantity_on_hand>0 and b.unit_cost_fcfa is null)>0 then null else round(coalesce(sum(b.quantity_on_hand*b.unit_cost_fcfa),0))::text end as valuation_fcfa,count(*) filter(where b.quantity_on_hand>0 and l.expires_at between current_date and current_date+30 and l.quality_state='available')::int as expiring_balances,count(*) filter(where b.quantity_on_hand>0 and (l.expires_at<current_date or l.quality_state<>'available'))::int as blocked_balances from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on c.id=b.item_id and c.organization_id=b.organization_id and c.app_id=b.app_id and c.activity_id=b.activity_id join bootik.bk_activities a on a.id=b.activity_id and a.organization_id=b.organization_id and a.app_id=b.app_id left join bootik.bk_product_lots l on l.id=b.lot_id left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' group by c.id,c.sku,c.display_name,a.display_name,r.minimum_quantity,r.target_quantity order by c.display_name,c.id limit 10001) r
$function$;

alter function bootik_rpc_private.bk_r107(uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r107(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r107(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r107(p1 uuid, p2 uuid, p3 uuid, p4 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r107($1,$2,$3,$4) $function$;

alter function public.bootik_rpc_bk_r107(uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r107(uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r107(uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r108(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('available',to_jsonb(r."available"::text),'unit_cost_fcfa',to_jsonb(r."unit_cost_fcfa"::text),'target_quantity',to_jsonb(r."target_quantity"::text),'unit_price_fcfa',to_jsonb(r."unit_price_fcfa"::text),'minimum_quantity',to_jsonb(r."minimum_quantity"::text),'quantity_damaged',to_jsonb(r."quantity_damaged"::text),'quantity_on_hand',to_jsonb(r."quantity_on_hand"::text),'quantity_reserved',to_jsonb(r."quantity_reserved"::text))),'[]'::jsonb) from (select b.id as balance_id,c.id as item_id,c.sku,c.barcode,c.display_name,c.base_unit_code,c.is_serialized,a.profile_code,a.id as activity_id,a.display_name as activity_name,l.lot_code,l.expires_at::text,l.quality_state,sl.label as storage_label,sl.location_code,b.quantity_on_hand,b.quantity_reserved,b.quantity_damaged,b.updated_at::text as stock_version,p.unit_price_fcfa,case when $6::boolean then b.unit_cost_fcfa else null end as unit_cost_fcfa,case when c.is_serialized or (b.lot_id is not null and (l.quality_state<>'available' or l.expires_at<current_date)) then 0 else greatest(0,b.quantity_on_hand-b.quantity_reserved-b.quantity_damaged) end as available,r.minimum_quantity,r.target_quantity,(select coalesce(jsonb_agg(jsonb_build_object('unit_code',iu.unit_code,'factor',iu.to_base_factor) order by iu.unit_role,iu.unit_code),'[]'::jsonb) from bootik.bk_item_units iu where iu.item_id=c.id and iu.organization_id=c.organization_id and iu.app_id=c.app_id and iu.activity_id=c.activity_id and iu.unit_role in ('base','sale')) as sale_units from bootik.bk_inventory_balances b join bootik.bk_catalog_items c on (c.id,c.organization_id,c.activity_id,c.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_sale_prices p on (p.item_id,p.organization_id,p.activity_id,p.app_id)=(b.item_id,b.organization_id,b.activity_id,b.app_id) join bootik.bk_activities a on (a.id,a.organization_id,a.app_id)=(b.activity_id,b.organization_id,b.app_id) left join bootik.bk_product_lots l on (l.id,l.item_id,l.activity_id,l.organization_id,l.app_id)=(b.lot_id,b.item_id,b.activity_id,b.organization_id,b.app_id) left join bootik.bk_storage_locations sl on (sl.id,sl.organization_id,sl.activity_id,sl.location_id,sl.app_id)=(b.storage_location_id,b.organization_id,b.activity_id,b.location_id,b.app_id) left join bootik.bk_reorder_policies r on (r.organization_id,r.app_id,r.activity_id,r.location_id,r.item_id)=(b.organization_id,b.app_id,b.activity_id,b.location_id,b.item_id) where b.organization_id=$1 and b.app_id=$2 and b.location_id=$4 and bootik.bk_can_access_activity($1,$2,$3,$4,b.activity_id) and bootik.bk_resource_catalog($1,$2,$3,$4,b.activity_id,b.storage_location_id) and a.status='active' and c.status='active' and ($5::uuid is null or b.id>$5::uuid) order by b.id limit 501) r
$function$;

alter function bootik_rpc_private.bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r108(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 boolean)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r108($1,$2,$3,$4,$5,$6) $function$;

alter function public.bootik_rpc_bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) owner to postgres;

revoke all on function public.bootik_rpc_bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r108(uuid, uuid, uuid, uuid, uuid, boolean) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r109(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_objective_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r109(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r109(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r109(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r109(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r109($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r109(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r109(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r109(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r110(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_charge_state($1,$2,$3,$4,$5) as data) r
$function$;

alter function bootik_rpc_private.bk_r110(uuid, uuid, uuid, uuid, uuid) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r110(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r110(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r110(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r110($1,$2,$3,$4,$5) $function$;

alter function public.bootik_rpc_bk_r110(uuid, uuid, uuid, uuid, uuid) owner to postgres;

revoke all on function public.bootik_rpc_bk_r110(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r110(uuid, uuid, uuid, uuid, uuid) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r111(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_objective_create($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r111(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r111($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r111(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r112(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_charge_action($1,$2,$3,$4,$5,$6,$7::jsonb) as event_id) r
$function$;

alter function bootik_rpc_private.bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r112(p1 uuid, p2 uuid, p3 uuid, p4 uuid, p5 uuid, p6 uuid, p7 jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r112($1,$2,$3,$4,$5,$6,$7) $function$;

alter function public.bootik_rpc_bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) owner to postgres;

revoke all on function public.bootik_rpc_bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r112(uuid, uuid, uuid, uuid, uuid, uuid, jsonb) to service_role;

CREATE OR REPLACE FUNCTION bootik_rpc_private.bk_r113(p1 integer)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select bootik.bk_edge_auth_attempt($1) as allowed) r
$function$;

alter function bootik_rpc_private.bk_r113(integer) owner to bootik_runtime;

revoke all on function bootik_rpc_private.bk_r113(integer) from public, anon, authenticated;

grant execute on function bootik_rpc_private.bk_r113(integer) to service_role;

CREATE OR REPLACE FUNCTION public.bootik_rpc_bk_r113(p1 integer)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$ select bootik_rpc_private.bk_r113($1) $function$;

alter function public.bootik_rpc_bk_r113(integer) owner to postgres;

revoke all on function public.bootik_rpc_bk_r113(integer) from public, anon, authenticated;

grant execute on function public.bootik_rpc_bk_r113(integer) to service_role;

commit;
