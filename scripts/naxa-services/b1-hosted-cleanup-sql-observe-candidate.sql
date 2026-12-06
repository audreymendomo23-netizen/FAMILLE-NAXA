-- Candidate fallback on hosted FAMILLE-NAXA where net.http_request_queue has broad SELECT grants.
-- This is observation ONLY: no HTTP, secrets, deletion, data-path output or purge.
-- Explicitly authorized installation required; cron initially inactive.
begin;
do $guard$
begin
 if to_regprocedure('public.ns_attendance_orphan_candidates(integer)') is null or to_regclass('cron.job') is null then
   raise exception 'NS_CLEANUP_PREREQUISITES_MISSING';
 end if;
 if exists(select 1 from cron.job where jobname='ns-attendance-inventory-observe-b1') then
   raise exception 'NS_CLEANUP_JOB_ALREADY_EXISTS_REVIEW_FIRST';
 end if;
end
$guard$;
select cron.schedule('ns-attendance-inventory-observe-b1','*/15 * * * *',
 $job$select count(*) as bounded_candidate_count from public.ns_attendance_orphan_candidates(100);$job$);
select cron.alter_job(job_id:=jobid,active:=false) from cron.job where jobname='ns-attendance-inventory-observe-b1';
do $verify$
begin
 if (select count(*) from cron.job where jobname='ns-attendance-inventory-observe-b1' and not active)<>1 then
   raise exception 'NS_CLEANUP_JOB_NOT_DISABLED';
 end if;
end
$verify$;
commit;
-- Activation distincte: cron.alter_job on the exact job id after approved read-only review.
-- Rollback: select cron.unschedule('ns-attendance-inventory-observe-b1');
-- This is not the final scheduled deletion worker; separate authorization and a safe
-- scheduler-to-worker transport are required before destructive operation.
