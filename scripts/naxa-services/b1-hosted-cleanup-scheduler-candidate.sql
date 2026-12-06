-- B1-06 candidate only. Never run on hosted database without separate authorization.
-- Prerequisite: reviewed v17 inventory installed, Edge deployed in observe-only mode.
-- A dedicated random secret must be provisioned in Vault and the Edge environment separately.
-- No literal secret or privileged API key belongs in this file or cron.job.command.
begin;
do $guard$
begin
 if to_regprocedure('public.ns_attendance_orphan_candidates(integer)') is null
 or to_regprocedure('public.ns_purge_expired_attendance_staging(integer)') is null
 or to_regclass('vault.decrypted_secrets') is null
 or to_regclass('cron.job') is null
 or to_regclass('net.http_request_queue') is null then
   raise exception 'NS_CLEANUP_PREREQUISITES_MISSING';
 end if;
 if exists(select 1 from cron.job where jobname='ns-attendance-cleanup-observe-b1') then
   raise exception 'NS_CLEANUP_JOB_ALREADY_EXISTS_REVIEW_FIRST';
 end if;
 if (select count(*) from vault.decrypted_secrets where name='ns_attendance_cleanup_observe_b1' and length(decrypted_secret)>=32)<>1 then
   raise exception 'NS_CLEANUP_DEDICATED_SECRET_NOT_READY';
 end if;
 -- Do not attempt to revoke managed extension privileges; stop if application roles can inspect requests.
 if has_table_privilege('anon','net.http_request_queue','SELECT')
 or has_table_privilege('authenticated','net.http_request_queue','SELECT') then
   raise exception 'NS_CLEANUP_REQUEST_QUEUE_EXPOSED';
 end if;
end
$guard$;
-- Fixed target, no external URL or caller-supplied path. Explicit observation header
-- means this job cannot delete even if the function's server mode changes.
select cron.schedule('ns-attendance-cleanup-observe-b1','*/15 * * * *',$job$
 select net.http_post(
   url:='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/naxa-services-attendance-cleanup',
   headers:=jsonb_build_object('Content-Type','application/json','x-ns-cleanup-mode','observe',
     'x-ns-cleanup-secret',(select decrypted_secret from vault.decrypted_secrets where name='ns_attendance_cleanup_observe_b1')),
   body:='{}'::jsonb,timeout_milliseconds:=10000
 );
$job$);
-- No execution on installation: separate activation after review.
select cron.alter_job(jobid:=jobid,active:=false) from cron.job where jobname='ns-attendance-cleanup-observe-b1';
do $verify$
begin
 if (select count(*) from cron.job where jobname='ns-attendance-cleanup-observe-b1' and not active)<>1 then
   raise exception 'NS_CLEANUP_JOB_NOT_DISABLED';
 end if;
end
$verify$;
commit;
-- Rollback of this candidate only: select cron.unschedule('ns-attendance-cleanup-observe-b1');
-- Never include the destructive activation here.
