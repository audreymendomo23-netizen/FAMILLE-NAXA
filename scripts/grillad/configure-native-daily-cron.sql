-- Trusted database-native alternative to the HTTP daily dispatcher, no secret needed.
-- Existing service_role-only RPCs; no permission changes, no JWT fabrication.
-- Deploy exactly once in FAMILLE-NAXA. Separate jobs isolate failures.
begin;
do $guard$
begin
 if exists(select 1 from cron.job where jobname='grillad-daily-dispatch-v1' or jobname like 'grillad-native-%') then raise exception 'GRILLAD_DAILY_ALREADY_SCHEDULED';end if;
 if not pg_has_role(current_user,'service_role','MEMBER') then raise exception 'GRILLAD_CRON_ROLE_DENIED';end if;
end $guard$;
select cron.schedule('grillad-native-daily-summary-v1','*/2 * * * *',$job$begin; set local role service_role; select public.grillad_daily_tick(100); commit;$job$);
select cron.schedule('grillad-native-attendance-photo-purge-v1','*/2 * * * *',$job$begin; set local role service_role; select public.grillad_purge_attendance_photos(); commit;$job$);
select cron.schedule('grillad-native-central-reconciliation-v1','*/2 * * * *',$job$begin; set local role service_role; select public.grillad_central_reconcile(100); commit;$job$);
select cron.schedule('grillad-native-security-projection-v1','*/2 * * * *',$job$begin; set local role service_role; select public.grillad_security_tick(100); commit;$job$);
select cron.schedule('grillad-native-support-call-purge-v1','*/2 * * * *',$job$begin; set local role service_role; select public.grillad_support_call_purge(); commit;$job$);
commit;
