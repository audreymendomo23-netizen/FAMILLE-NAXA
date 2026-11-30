-- Candidate only. Storage buckets private, uploads through a scoped server adapter.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('cotiz-kyc-private','cotiz-kyc-private',false,5242880,array['image/jpeg','image/png','application/pdf']),
 ('cotiz-avatar-private','cotiz-avatar-private',false,2097152,array['image/jpeg','image/png'])
on conflict (id) do nothing;
-- Explicit restrictive policies prevent permissive policies from other apps opening these buckets.
create policy cotiz_b1_storage_deny_direct on storage.objects as restrictive for all to anon,authenticated using(bucket_id not in ('cotiz-kyc-private','cotiz-avatar-private')) with check(bucket_id not in ('cotiz-kyc-private','cotiz-avatar-private'));
commit;
