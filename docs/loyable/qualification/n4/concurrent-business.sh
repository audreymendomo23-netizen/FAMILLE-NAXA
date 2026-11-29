#!/usr/bin/env bash
set -euo pipefail
container_id="$1"
psql_exec(){ docker exec -i "$container_id" psql -X -U postgres -d loyable_race -v ON_ERROR_STOP=1 "$@"; }
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
psql_exec <<'SQL'
insert into public.ly_auth_orgs(id,name) values('00000000-0000-4000-8000-000000000001','Concurrent synthetic org');
insert into public.ly_auth_sites(id,org_id,name) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Concurrent site');
insert into public.ly_bill_subscription(org_id,room_count,paid_rooms,valid_until) values('00000000-0000-4000-8000-000000000001',1,1,now()+interval '1 day');
insert into public.ly_architecture(org_id,premium_entitled,multi_associate) values('00000000-0000-4000-8000-000000000001',true,true);
insert into public.ly_property_unit(id,org_id,site_id,label) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','Concurrent unit');
insert into auth.users(id) values('00000000-0000-4000-8000-000000000010');
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000010','LY-RACE10','race-10@example.invalid','00000000-0000-4000-8000-000000000001','Fixture 10','owner',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000004',gen_random_uuid(),gen_random_uuid(),'00000000-0000-4000-8000-000000000005');

insert into auth.users(id) values('00000000-0000-4000-8000-000000000012');
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000012','LY-RACE12','race-12@example.invalid','00000000-0000-4000-8000-000000000001','Fixture 12','associate',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000006',gen_random_uuid(),gen_random_uuid(),'00000000-0000-4000-8000-000000000011');
insert into public.ly_auth_scopes(account_id,org_id,site_id) values('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
insert into auth.users(id) values('00000000-0000-4000-8000-000000000014');
insert into public.ly_auth_accounts(id,auth_user_id,login_id,auth_alias,org_id,display_name,role_code,password_change_required,discovery_completed,tour_completed,accepted_legal_documents) values('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000014','LY-RACE14','race-14@example.invalid','00000000-0000-4000-8000-000000000001','Fixture 14','associate',false,true,true,array['terms:2026-11-v1','privacy:2026-11-v1']);
insert into public.ly_auth_devices(id,account_id,installation_id,session_id,refresh_hash) values('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000007',gen_random_uuid(),gen_random_uuid(),'00000000-0000-4000-8000-000000000013');
insert into public.ly_auth_scopes(account_id,org_id,site_id) values('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
SQL
# Two real PostgreSQL sessions compete for 60% of the same unit.
psql_exec -At >"$out/a" <<'SQL' &
begin;
select pg_advisory_xact_lock(hashtextextended('loyable-property:'||'00000000-0000-4000-8000-000000000001',0));
select pg_sleep(1);
select public.ly_arch_workspace('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000005','associate_share',jsonb_build_object('event_id','00000000-0000-4000-8000-000000000020','account_id','00000000-0000-4000-8000-000000000006','scope_kind','unit','scope_id','00000000-0000-4000-8000-000000000003','month',date_trunc('month',now() at time zone 'Africa/Douala')::date,'bps',6000,'basis','net_collected_rent','convention','Concurrency fixture','confirmed',true));
commit;
SQL
pa=$!
psql_exec -At >"$out/b" <<'SQL' &
select public.ly_arch_workspace('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000005','associate_share',jsonb_build_object('event_id','00000000-0000-4000-8000-000000000021','account_id','00000000-0000-4000-8000-000000000007','scope_kind','unit','scope_id','00000000-0000-4000-8000-000000000003','month',date_trunc('month',now() at time zone 'Africa/Douala')::date,'bps',6000,'basis','net_collected_rent','convention','Concurrency fixture','confirmed',true));
SQL
pb=$!
wait "$pa"; wait "$pb"
python3 - "$out/a" "$out/b" <<'PY'
import json,sys
from pathlib import Path
results=[json.loads(l) for f in sys.argv[1:] for l in Path(f).read_text().splitlines() if l.startswith('{')]
assert len(results)==2, results
assert sum(r.get('ok') is True for r in results)==1,results
assert sum(r.get('error')=='share_over_100' for r in results)==1,results
PY
test "$(psql_exec -Atc "select count(*)||':'||sum(bps) from public.ly_associate_share where unit_id='00000000-0000-4000-8000-000000000003'")" = "1:6000"
echo LOYABLE_CONCURRENT_SHARE_PASS
# Same idempotency key on two independent connections: both return the same result, one write.
psql_exec -At >"$out/c" <<'SQL' &
select public.ly_property_workspace('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000005','create_unit',jsonb_build_object('event_id','00000000-0000-4000-8000-000000000008','site_id','00000000-0000-4000-8000-000000000002','label','Concurrent replay unit'));
SQL
pc=$!
psql_exec -At >"$out/d" <<'SQL' &
select public.ly_property_workspace('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000005','create_unit',jsonb_build_object('event_id','00000000-0000-4000-8000-000000000008','site_id','00000000-0000-4000-8000-000000000002','label','Concurrent replay unit'));
SQL
pd=$!
wait "$pc"; wait "$pd"
python3 - "$out/c" "$out/d" <<'PY'
import json,sys
from pathlib import Path
a,b=(json.loads(Path(f).read_text()) for f in sys.argv[1:])
assert a==b and a.get('ok') is True,(a,b)
PY
test "$(psql_exec -Atc "select count(*) from public.ly_property_unit where id='00000000-0000-4000-8000-000000000008'")" = 1
echo LOYABLE_CONCURRENT_IDEMPOTENCE_PASS
