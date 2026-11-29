-- Apply only to a disposable Supabase stack, before the bucket is created via Storage API.
-- Restrictive policy also blocks access if another application's permissive policy exists.
create policy ly_private_staging_no_direct on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'loyable-private-staging') with check (bucket_id <> 'loyable-private-staging');
