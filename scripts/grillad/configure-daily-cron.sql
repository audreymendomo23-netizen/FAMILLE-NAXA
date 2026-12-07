-- Administrative activation only. FAMILLE-NAXA, after the matching Vault/Edge secret is securely configured.
-- Never commit or print the secret. A two-minute polling cadence matches the existing push/Drive jobs.
begin;
do $guard$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='GRILLAD_DAILY_SECRET' and length(decrypted_secret)>=32) then raise exception 'GRILLAD_DAILY_VAULT_NOT_READY';end if;
 if exists(select 1 from cron.job where jobname='grillad-daily-dispatch-v1') then raise exception 'GRILLAD_DAILY_JOB_ALREADY_EXISTS';end if;
end $guard$;
select cron.schedule('grillad-daily-dispatch-v1','*/2 * * * *',$job$
 select net.http_post(
  url:='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-daily',
  headers:=jsonb_build_object('Content-Type','application/json','x-grillad-job-secret',s.decrypted_secret),
  body:='{}'::jsonb,timeout_milliseconds:=120000
 ) from vault.decrypted_secrets s
 where s.name='GRILLAD_DAILY_SECRET' and length(s.decrypted_secret)>=32
$job$);
commit;
