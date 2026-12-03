-- Execute only after qualification; exactly one native owner created by My NAXA, no hard-coded identity.
do $grant$ declare n integer; begin
 select count(*) into n from naxa_control_private.loyable_owner_requests r join public.ly_auth_accounts a on a.id=r.id and a.auth_user_id=r.auth_user_id where r.state='complete' and a.role_code='owner' and a.active and not a.reset_pending and not a.password_change_required;
 if n<>1 then raise exception 'Expected one eligible test owner'; end if;
 update public.ly_auth_accounts a set legal_test_until=now()+interval '7 days',legal_test_ack_at=null from naxa_control_private.loyable_owner_requests r where r.id=a.id and r.auth_user_id=a.auth_user_id and r.state='complete' and a.role_code='owner' and a.active and not a.reset_pending and not a.password_change_required;
end $grant$;
