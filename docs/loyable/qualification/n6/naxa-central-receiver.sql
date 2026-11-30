-- Install only in the existing NAXA central support database after operator-approved identity mapping.
-- The original NAXA support queue reads tickets_support(type='support_naxa', pharmacie_id=NULL).
begin;
create table public.ly_bridge_naxa_profile(
 loyable_account_id uuid primary key,loyable_org_id uuid not null,naxa_profile_id uuid not null unique references public.profiles(id),active boolean not null default true
);
create table public.ly_bridge_naxa_ticket(
 loyable_ticket_id uuid primary key references public.tickets_support(id),loyable_account_id uuid not null references public.ly_bridge_naxa_profile(loyable_account_id),
 naxa_profile_id uuid not null references public.profiles(id)
);
create table public.ly_bridge_naxa_receipt(id uuid primary key,payload jsonb not null,remote_ref text not null,received_at timestamptz not null default now());
create function public.ly_bridge_naxa_receive(p_id uuid,p jsonb) returns text language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare k text;tid uuid;mid uuid;who uuid;acct uuid;ref text;status text;cat text;
begin
 if p->>'app' is distinct from 'loyable' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select remote_ref into ref from public.ly_bridge_naxa_receipt where id=p_id and payload=p;
 if found then return ref;end if;if exists(select 1 from public.ly_bridge_naxa_receipt where id=p_id) then return null;end if;
 k:=p->>'kind';tid:=(p->>'ticket_id')::uuid;perform pg_advisory_xact_lock(hashtextextended(tid::text,1));
 if k='ticket' then
 acct:=(p->>'requester_id')::uuid;
 select x.naxa_profile_id into who from public.ly_bridge_naxa_profile x join public.profiles pr on pr.id=x.naxa_profile_id and pr.actif and pr.role::text='client' where x.loyable_account_id=acct and x.loyable_org_id=(p->>'org_id')::uuid and x.active;
 if not found or length(trim(p->>'subject')) not between 3 and 160 then return null;end if;
 cat:=case p->>'category' when 'account' then 'compte' when 'technical' then 'technique' when 'camera' then 'technique' when 'maintenance' then 'signalement' else 'autre' end;
 if exists(select 1 from public.tickets_support where id=tid) and not exists(select 1 from public.ly_bridge_naxa_ticket where loyable_ticket_id=tid and loyable_account_id=acct and naxa_profile_id=who) then return null;end if;
 insert into public.tickets_support(id,auteur_profile_id,pharmacie_id,type,sujet,categorie,statut) values(tid,who,null,'support_naxa','[LOYABLE] '||trim(p->>'subject'),cat,'ouvert') on conflict(id) do nothing;
 insert into public.ly_bridge_naxa_ticket values(tid,acct,who) on conflict do nothing;
 elsif k in ('ticket_reply','ticket_state') then
 select l.naxa_profile_id,t.statut::text into who,status from public.ly_bridge_naxa_ticket l join public.ly_bridge_naxa_profile x on x.loyable_account_id=l.loyable_account_id and x.naxa_profile_id=l.naxa_profile_id and x.active join public.profiles pr on pr.id=x.naxa_profile_id and pr.actif join public.tickets_support t on t.id=l.loyable_ticket_id and t.auteur_profile_id=l.naxa_profile_id and t.type='support_naxa' and t.pharmacie_id is null where l.loyable_ticket_id=tid for update of t;
 if not found then return null;end if;
 if k='ticket_reply' then
 mid:=(p->>'message_id')::uuid;
 if status='ferme' or length(trim(p->>'body')) not between 1 and 2000 then return null;end if;
 insert into public.messages_support(id,ticket_id,auteur_profile_id,auteur_support_agent_id,contenu,interne) values(mid,tid,who,null,trim(p->>'body'),false) on conflict(id) do nothing;
 if not exists(select 1 from public.messages_support where id=mid and ticket_id=tid and auteur_profile_id=who and contenu=trim(p->>'body') and not interne) then return null;end if;
 elsif p->>'state'='closed' then
 if status not in ('resolu','ferme') then return null;end if;update public.tickets_support set statut='ferme',last_activity_at=now() where id=tid;
 else return null;end if;
 else return null;end if;
 ref:=tid::text;insert into public.ly_bridge_naxa_receipt values(p_id,p,ref,now());return ref;
exception when data_exception or check_violation or not_null_violation or foreign_key_violation then return null;
end $f$;
-- Pull only public central-agent replies for explicitly mapped tickets, never internal notes.
create function public.ly_bridge_naxa_pull(p_ticket uuid,p_after timestamptz) returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $f$
 select jsonb_build_object('ticket_id',t.id,'remote_ref',t.id::text,'state',case t.statut::text when 'ouvert' then 'open' when 'en_cours' then 'assigned' when 'en_attente_client' then 'waiting_customer' when 'resolu' then 'resolved' when 'ferme' then 'closed' end,'replies',coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at,m.id) from (select id,contenu as body,created_at from public.messages_support where ticket_id=t.id and not interne and auteur_support_agent_id is not null and created_at>=coalesce(p_after,'epoch') order by created_at,id limit 100)m),'[]'::jsonb))
 from public.tickets_support t join public.ly_bridge_naxa_ticket l on l.loyable_ticket_id=t.id join public.ly_bridge_naxa_profile p on p.loyable_account_id=l.loyable_account_id and p.naxa_profile_id=l.naxa_profile_id and p.active where t.id=p_ticket and t.type='support_naxa' and t.pharmacie_id is null
$f$;
do $f$ declare t text;begin foreach t in array array['ly_bridge_naxa_profile','ly_bridge_naxa_ticket','ly_bridge_naxa_receipt'] loop execute format('alter table public.%I enable row level security',t);execute format('alter table public.%I force row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select,insert,update on public.%I to service_role',t);end loop;end $f$;
revoke all on function public.ly_bridge_naxa_receive(uuid,jsonb),public.ly_bridge_naxa_pull(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.ly_bridge_naxa_receive(uuid,jsonb),public.ly_bridge_naxa_pull(uuid,timestamptz) to service_role;
commit;
