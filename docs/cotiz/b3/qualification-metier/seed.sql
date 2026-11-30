insert into auth.users(id,aud,role,email) values
 ('00000000-0000-4000-8000-000000000101','authenticated','authenticated','b3-president@example.invalid'),
 ('00000000-0000-4000-8000-000000000102','authenticated','authenticated','b3-secretary@example.invalid'),
 ('00000000-0000-4000-8000-000000000103','authenticated','authenticated','b3-member@example.invalid'),
 ('00000000-0000-4000-8000-000000000104','authenticated','authenticated','b3-outsider@example.invalid');
insert into auth.sessions(id,user_id,created_at,updated_at) select ('00000000-0000-4000-8000-00000000020'||right(id::text,1))::uuid,id,now(),now() from auth.users where email like 'b3-%@example.invalid';
insert into public.cz_b1_profiles(id,phone,name,verified,phone_verified,organizer,consent_version)
 select id,'+23700000010'||right(id::text,1),email,true,true,true,'fixture-b3' from auth.users where email like 'b3-%@example.invalid';
insert into public.cz_b1_devices(session_id,member_id,device_id,label) select id,user_id,gen_random_uuid(),'fixture' from auth.sessions where user_id in(select id from public.cz_b1_profiles);
insert into public.cz_b1_groups(id,creator,dossier,state,version) values('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','{"name":"B3 fixture","capacity_max":20,"capacity_min":1,"capacity_target":3,"parts":1,"visibility":"private"}','active',1);
insert into public.cz_b1_memberships(group_id,member_id) select '00000000-0000-4000-8000-000000000300',id from public.cz_b1_profiles where id<>'00000000-0000-4000-8000-000000000104';
insert into public.cz_b1_mandates(group_id,member_id,role,state) values
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','president','accepted'),
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000102','secretary','accepted');

-- Extra specialist mandates for independent review. Fixtures only.
insert into public.cz_b1_mandates(group_id,member_id,role,state) values
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000101','mediator','accepted'),
 ('00000000-0000-4000-8000-000000000300','00000000-0000-4000-8000-000000000102','discipline','accepted');
