-- Exercise the QR contract against the candidate source before taking the archive.
-- The independent reader and every share created by this check are rolled back.
begin;
insert into auth.sessions (id, user_id) values
  ('99999999-9999-4999-8999-999999999991', '22222222-2222-4222-8222-222222222222');
insert into public.cz_b1_devices (session_id, member_id, device_id, label) values
  ('99999999-9999-4999-8999-999999999991', '22222222-2222-4222-8222-222222222222',
   '99999999-9999-4999-8999-999999999992', 'QR reader fixture');

set local role service_role;
do $qr_contract$
declare
  owner_id constant uuid := '11111111-1111-4111-8111-111111111111';
  owner_session constant uuid := '44444444-4444-4444-8444-444444444444';
  reader_id constant uuid := '22222222-2222-4222-8222-222222222222';
  reader_session constant uuid := '99999999-9999-4999-8999-999999999991';
  verified_hash constant text := encode(sha256(convert_to('fixture-verified-only', 'UTF8')), 'hex');
  named_hash constant text := encode(sha256(convert_to('fixture-verified-with-name', 'UTF8')), 'hex');
  named_share_id uuid;
  resolved jsonb;
begin
  perform public.cz_b1_extended(owner_id, 'aal1', owner_session, 'share_create',
    jsonb_build_object('hash', verified_hash, 'attributes', array['verified'], 'expires_at', now() + interval '1 hour'),
    gen_random_uuid());
  named_share_id := (public.cz_b1_extended(owner_id, 'aal1', owner_session, 'share_create',
    jsonb_build_object('hash', named_hash, 'attributes', array['verified', 'name'], 'expires_at', now() + interval '1 hour'),
    gen_random_uuid())->>'id')::uuid;

  resolved := public.cz_b1_extended(reader_id, 'aal1', reader_session, 'share_resolve',
    jsonb_build_object('hash', verified_hash), gen_random_uuid());
  if resolved is distinct from '{"verified":true}'::jsonb then
    raise exception 'verification-only share returned unexpected fields';
  end if;

  resolved := public.cz_b1_extended(reader_id, 'aal1', reader_session, 'share_resolve',
    jsonb_build_object('hash', named_hash), gen_random_uuid());
  if resolved is distinct from '{"verified":true,"name":"Fixture owner"}'::jsonb then
    raise exception 'named share returned fields outside the consented projection';
  end if;

  -- Put the synthetic share exactly on the server cutoff without wall-clock waits.
  update public.cz_b1_shares set expires_at = now()
    where id = named_share_id and revoked_at is null;
  if not found then
    raise exception 'unrevoked expiry fixture not found';
  end if;

  begin
    perform public.cz_b1_extended(reader_id, 'aal1', reader_session, 'share_resolve',
      jsonb_build_object('hash', named_hash), gen_random_uuid());
    raise exception 'share resolved at the expiration cutoff' using errcode = 'check_violation';
  exception when raise_exception then
    if sqlerrm is distinct from 'expired' then
      raise;
    end if;
  end;

  resolved := public.cz_b1_extended(reader_id, 'aal1', reader_session, 'share_resolve',
    jsonb_build_object('hash', verified_hash), gen_random_uuid());
  if resolved is distinct from '{"verified":true}'::jsonb then
    raise exception 'reader or independent share was invalidated by the expiry fixture';
  end if;
end;
$qr_contract$;
rollback;
\echo COTIZ_B1_QR_SELECTIVE_FIELDS_AND_EXPIRY_PASS
