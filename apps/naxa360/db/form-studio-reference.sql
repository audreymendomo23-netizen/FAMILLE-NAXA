-- Reference Form Studio. Existing collect_form is the sole published runtime schema.
begin;
create role n360_form_studio nologin;
grant usage on schema naxa360_ref to n360_form_studio;
create table naxa360_ref.collect_studio_access(tenant_id text not null,actor_id text not null,db_login name not null,capability text not null check(capability in ('read','author','approve')),primary key(tenant_id,actor_id,db_login,capability));
alter table naxa360_ref.collect_studio_access enable row level security;
create policy studio_access on naxa360_ref.collect_studio_access for select to n360_form_studio using(db_login=current_user);
grant select on naxa360_ref.collect_studio_access to n360_form_studio;
create table naxa360_ref.collect_form_draft(
 tenant_id text not null,form_id text not null,version integer not null check(version>0),product_id text not null,effective tstzrange not null,
 fields jsonb not null check(jsonb_typeof(fields)='array'),labels jsonb not null check(jsonb_typeof(labels)='object'),max_offline_days integer not null check(max_offline_days>=0),author_id text not null,authored_at timestamptz not null,
 primary key(tenant_id,form_id,version),check(not isempty(effective) and lower_inc(effective) and not upper_inc(effective) and not lower_inf(effective) and not upper_inf(effective)));
alter table naxa360_ref.collect_form_draft enable row level security;
create policy draft_read on naxa360_ref.collect_form_draft for select to n360_form_studio using(exists(select 1 from naxa360_ref.collect_studio_access a where a.tenant_id=collect_form_draft.tenant_id and a.db_login=current_user));
create policy draft_insert on naxa360_ref.collect_form_draft for insert to n360_form_studio with check(exists(select 1 from naxa360_ref.collect_studio_access a where a.tenant_id=collect_form_draft.tenant_id and a.db_login=current_user and a.actor_id=collect_form_draft.author_id and a.capability='author'));
grant select,insert on naxa360_ref.collect_form_draft to n360_form_studio;
create policy studio_form_read on naxa360_ref.collect_form for select to n360_form_studio using(exists(select 1 from naxa360_ref.collect_studio_access a where a.tenant_id=collect_form.tenant_id and a.db_login=current_user));
grant select on naxa360_ref.collect_form to n360_form_studio;
create table naxa360_ref.collect_form_publication(tenant_id text not null,form_id text not null,version integer not null,approved_by text not null,published_at timestamptz not null,primary key(tenant_id,form_id,version),foreign key(tenant_id,form_id,version) references naxa360_ref.collect_form_draft);
create function naxa360_ref.publish_collect_form(t text,f text,v integer,a text,at_time timestamptz) returns jsonb language plpgsql security definer set search_path=pg_catalog as $studio$
declare d naxa360_ref.collect_form_draft%rowtype;
begin
 if not exists(select 1 from naxa360_ref.collect_studio_access where tenant_id=t and actor_id=a and db_login=session_user and capability='approve') then raise exception 'FORBIDDEN'; end if;
 select * into d from naxa360_ref.collect_form_draft where tenant_id=t and form_id=f and version=v;
 if not found then raise exception 'NOT_FOUND'; end if;
 if d.author_id=a then raise exception 'SELF_APPROVAL'; end if;
 if exists(select 1 from naxa360_ref.collect_form_publication where tenant_id=t and form_id=f and version=v) then return jsonb_build_object('status','PUBLISHED','replayed',true); end if;
 if lower(d.effective)<at_time then raise exception 'STALE_REVISION'; end if;
 insert into naxa360_ref.collect_form values(d.tenant_id,d.form_id,d.version,d.product_id,d.effective,d.fields,d.max_offline_days);
 insert into naxa360_ref.collect_form_publication values(t,f,v,a,at_time);
 return jsonb_build_object('status','PUBLISHED','replayed',false);
exception when exclusion_violation or unique_violation then raise exception 'PUBLICATION_CONFLICT';
end $studio$;
revoke all on function naxa360_ref.publish_collect_form(text,text,integer,text,timestamptz) from public;
grant execute on function naxa360_ref.publish_collect_form(text,text,integer,text,timestamptz) to n360_form_studio;
revoke all on naxa360_ref.collect_studio_access,naxa360_ref.collect_form_draft,naxa360_ref.collect_form_publication from public;
commit;
