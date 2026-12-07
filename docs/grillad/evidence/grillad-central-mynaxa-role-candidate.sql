-- GrillaD-only candidate; keep AAL2 and live session checks; no grants or other application changes.
CREATE OR REPLACE FUNCTION grillad_private.central_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid;sid uuid;allowed boolean:=false;u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'GRILLAD_CENTRAL_DENIED' using errcode='42501';end if;
 begin sid:=(auth.jwt()->>'session_id')::uuid;exception when invalid_text_representation then raise exception 'GRILLAD_CENTRAL_DENIED' using errcode='42501';end;
 if sid is null or not exists(select 1 from auth.sessions where id=sid and user_id=u) then raise exception 'GRILLAD_CENTRAL_DENIED' using errcode='42501';end if;
 if to_regprocedure('naxa_control_private.operator_role()') is null then raise exception 'GRILLAD_CENTRAL_DENIED' using errcode='42501';end if;
 execute 'select coalesce(naxa_control_private.operator_role() = ''administrator'',false)' into allowed;
 if not allowed then raise exception 'GRILLAD_CENTRAL_DENIED' using errcode='42501';end if;
 select id into a from famille_core.applications where code='grillad';
 return jsonb_build_object('app','grillad','organizations',(select count(*) from famille_core.organization_apps where app_id=a and status='active'),'active_subscriptions',(select count(*) from famille_core.subscriptions where app_id=a and status='active' and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())),'open_support',(select count(*) from famille_core.support_tickets where app_id=a and status in ('open','in_progress','waiting_user') and deleted_at is null));
end $function$;
