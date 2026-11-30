-- B3 page read-model candidate, install only after all preceding B3 candidates, excluding anonymous collector.
begin;
create function public.cz_b3_page_read(p_actor uuid,p_session uuid,p_action text,p_payload jsonb,p_request uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,cotiz_b3_private as $$
declare g uuid:=(p_payload->>'group_id')::uuid; officer boolean; recordsj jsonb; outj jsonb;
begin
 perform require_member(g,p_actor,p_session);
 if p_action<>'page_read' then raise exception 'invalid';end if;
 officer:=has_role(g,p_actor,array['president','secretary','meetings','controller','auditor']);
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'label',coalesce(r.payload->>'title',r.payload->>'post',r.kind)||' — '||left(r.id::text,8),'state',r.state,'kind',r.kind,'version',r.version)),'[]') into recordsj
 from records r where r.group_id=g and (r.owner=p_actor or r.subject=p_actor or (r.reviewer=p_actor and has_role(g,p_actor,array['discipline','mediator'])) or exists(select 1 from case_parties cp where cp.record_id=r.id and cp.member_id=p_actor) or (officer and r.kind in ('meeting','minutes','rules','handover','mandate','candidacy')) or (r.kind='meeting' and r.state in ('scheduled','held')));
 outj:=jsonb_build_object(
 'record',recordsj,
 'meeting',coalesce((select jsonb_agg(value) from jsonb_array_elements(recordsj) where value->>'kind'='meeting'),'[]'),
 'appeal',coalesce((select jsonb_agg(value) from jsonb_array_elements(recordsj) where value->>'kind'='appeal'),'[]'),
 'case_report',coalesce((select jsonb_agg(value) from jsonb_array_elements(recordsj) where value->>'kind'='case_report'),'[]'),
 'discipline_case',coalesce((select jsonb_agg(value) from jsonb_array_elements(recordsj) where value->>'kind'='discipline_case'),'[]'),
 'member',coalesce((select jsonb_agg(jsonb_build_object('id',m.member_id,'label',p.name)) from public.cz_b1_memberships m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=g and m.active and p.verified),'[]'),
 'cycle',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'label',c.label,'state',c.state,'version',c.rules_version)) from public.cz_b2_cycles c where c.group_id=g and (officer or exists(select 1 from public.cz_b2_parts pp where pp.cycle_id=c.id and pp.member_id=p_actor))),'[]'),
 'election',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'label',e.post,'state',e.state,'mode',e.mode,'round',e.round,'allow_blank',e.allow_blank,'allow_abstain',e.allow_abstain)) from elections e where e.group_id=g and (officer or exists(select 1 from electors ee where ee.election_id=e.id and ee.member_id=p_actor))),'[]'),
 'candidate',coalesce((select jsonb_agg(jsonb_build_object('id',c.candidate_id,'label',c.label,'election_id',e.id,'state',case when c.eligible and (e.round=1 or c.qualified) then 'eligible' else 'pending' end)) from candidates c join elections e on e.id=c.election_id where e.group_id=g and (officer or exists(select 1 from electors ee where ee.election_id=e.id and ee.member_id=p_actor))),'[]'),
 'results',coalesce((select jsonb_agg(jsonb_build_object('id',rr.election_id::text||':'||rr.round,'label',e.post,'round',rr.round,'result',rr.result,'state',e.state)) from round_results rr join elections e on e.id=rr.election_id where e.group_id=g),'[]'),
 'mandate',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'label',m.role||' — '||p.name,'state',m.state)) from public.cz_b1_mandates m join public.cz_b1_profiles p on p.id=m.member_id where m.group_id=g and (officer or m.member_id=p_actor)),'[]'),
 'mandate_change',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'label',m.role||' — '||m.kind,'state',m.state)) from mandate_changes m where m.group_id=g and (officer or m.target_member=p_actor)),'[]'),
 'plan',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'label','Passation '||left(h.id::text,8),'state',h.state)) from handover_plans h where h.group_id=g and (officer or exists(select 1 from handover_items i join public.cz_b1_mandates m on m.id=i.old_mandate where i.plan_id=h.id and (i.new_member=p_actor or m.member_id=p_actor)))),'[]'),
 'document',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'label',d.kind||' v'||d.version,'state','published')) from documents d where d.group_id=g and (d.kind='minutes' or officer or exists(select 1 from handover_plans hp join handover_items hi on hi.plan_id=hp.id join public.cz_b1_mandates m on m.id=hi.old_mandate where hp.record_id=d.record_id and (hi.new_member=p_actor or m.member_id=p_actor)))),'[]'),
 'certificate',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'label','Certificat '||left(c.id::text,8),'state','issued')) from certificates c where c.group_id=g and (c.member_id=p_actor or c.issuer=p_actor)),'[]'),
 'share',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'label','Partage '||left(s.id::text,8),'state',case when s.revoked_at is not null then 'revoked' when s.expires_at<=now() then 'expired' else 'active' end)) from trust_shares s where s.group_id=g and s.owner=p_actor),'[]'),
 'share_received',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'label','Partage reçu '||left(s.id::text,8),'state','active')) from trust_shares s where s.group_id=g and s.recipient=p_actor and s.revoked_at is null and s.expires_at>now()),'[]'),
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'label','Pièce '||left(i.id::text,8),'state',i.state)) from evidence_items i where i.group_id=g and case_access(g,i.record_id,p_actor)),'[]')
 );
 return outj;
end $$;
revoke all on function public.cz_b3_page_read(uuid,uuid,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.cz_b3_page_read(uuid,uuid,text,jsonb,uuid) to service_role;
commit;
