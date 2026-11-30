// Component restoration in a fresh database: actual candidate rows, synthetic parent references.
// This is not a replacement for the full B1/B2 Auth and Storage disaster-recovery qualification.
import assert from 'node:assert/strict';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyCertificate,commitment,validateTrust,validateReceipt,sha} from './protocol.mjs';
const {Pool}=pg,url=new URL(process.env.DB_URL);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));assert.equal(process.env.GITHUB_ACTIONS,'true');
const source=new Pool({connectionString:url.href});
const dbname='cotiz_draw_restore_fixture';let target;
const scope=['cz_draw_keys','cz_draw_events','cz_b2_turns'];
const q=async(pool,sql,args=[]) => (await pool.query(sql,args)).rows;
const records=async(pool,table)=> (await q(pool,'select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),\'[]\'::jsonb) as rows from public.'+table+' t'))[0].rows;
try{
 const archive={format:1,scope,keys:await records(source,scope[0]),events:await records(source,scope[1]),turns:await records(source,scope[2])};
 assert.ok(archive.keys.length>=3&&archive.events.some(e=>e.event_key==='result')&&archive.events.some(e=>e.event_key.startsWith('participation:')));
 const key=randomBytes(32),iv=randomBytes(12),aad=Buffer.from('COTIZ-DRAW:RESTORE:V1'),plain=Buffer.from(JSON.stringify(archive));
 const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);const data=Buffer.concat([cipher.update(plain),cipher.final()]),tag=cipher.getAuthTag();
 function decrypt(buf){const dec=createDecipheriv('aes-256-gcm',key,iv);dec.setAAD(aad);dec.setAuthTag(tag);return JSON.parse(Buffer.concat([dec.update(buf),dec.final()]).toString())}
 const bad=Buffer.from(data);bad[0]^=1;assert.throws(()=>decrypt(bad));
 const restored=decrypt(data);key.fill(0);assert.deepEqual(restored,archive);assert.deepEqual(restored.scope,scope);
 await source.query('create database '+dbname);url.pathname='/'+dbname;target=new Pool({connectionString:url.href});
 await target.query('create table public.cz_b1_profiles(id uuid primary key);create table public.cz_b2_cycles(id uuid primary key,mode text not null default \'random\');create table public.cz_b2_parts(cycle_id uuid references public.cz_b2_cycles(id),member_id uuid references public.cz_b1_profiles(id),parts int,primary key(cycle_id,member_id));create table public.cz_b2_turns(id uuid primary key,cycle_id uuid references public.cz_b2_cycles(id),position int,member_id uuid references public.cz_b1_profiles(id),part_no int,state text,remittance_note text,remittance_by uuid,remitted_at timestamptz,acknowledged_at timestamptz,deferral_date date,deferral_state text,deferral_requested_by uuid,deferral_requested_at timestamptz,deferral_reviewed_by uuid,deferral_reviewed_at timestamptz,substitute_member uuid,substitution_state text,substitution_reason text,substitution_requested_at timestamptz,substitution_decided_at timestamptz,substitution_reviewed_by uuid,substitution_reviewed_at timestamptz,unique(cycle_id,position),unique(cycle_id,member_id,part_no));');
 for(const id of new Set([...archive.keys.map(x=>x.member_id),...archive.events.map(x=>x.actor)]))await target.query('insert into public.cz_b1_profiles values($1)',[id]);
 for(const id of new Set([...archive.keys,...archive.events].map(x=>x.cycle_id)))await target.query('insert into public.cz_b2_cycles values($1)',[id]);
 const parts=await q(source,'select cycle_id,member_id,parts from public.cz_b2_parts where cycle_id=any($1::uuid[])',[Array.from(new Set(archive.keys.map(x=>x.cycle_id)))]);
 for(const p of parts)await target.query('insert into public.cz_b2_parts values($1,$2,$3)',[p.cycle_id,p.member_id,p.parts]);
 await target.query(await readFile(new URL('./draw.sql',import.meta.url),'utf8'));
 for(const table of scope)assert.deepEqual(await records(target,table),[]);
 await target.query('insert into public.cz_draw_keys select * from jsonb_populate_recordset(null::public.cz_draw_keys,$1::jsonb)',[JSON.stringify(restored.keys)]);
 await target.query('insert into public.cz_draw_events select * from jsonb_populate_recordset(null::public.cz_draw_events,$1::jsonb)',[JSON.stringify(restored.events)]);
 await target.query('insert into public.cz_b2_turns select * from jsonb_populate_recordset(null::public.cz_b2_turns,$1::jsonb)',[JSON.stringify(restored.turns)]);
 for(const [table,rows] of [[scope[0],archive.keys],[scope[1],archive.events],[scope[2],archive.turns]])assert.deepEqual(await records(target,table),rows);
 const checked=await records(target,scope[1]);let count=0;
 for(const e of checked.filter(x=>x.event_key==='result')){
  const f=checked.find(x=>x.cycle_id===e.cycle_id&&x.event_key==='freeze')?.data;assert.ok(f);validateTrust(f.trust,f.manifest);assert.equal(commitment(f.manifest),f.commitment);
  await verifyCertificate(e.data,f.trust,f.commitment);count++;
 }
 assert.ok(count>=3);const official=checked.find(x=>x.event_key==='official_publication');assert.ok(official);const restoredOrder=await q(target,'select position,member_id,part_no from public.cz_b2_turns where cycle_id=$1 order by position',[official.cycle_id]);assert.deepEqual(restoredOrder,official.data.turns);await assert.rejects(target.query('delete from public.cz_b2_turns where cycle_id=$1',[official.cycle_id]));
 const acl=await q(target,"select relname,relrowsecurity,has_table_privilege('anon',oid,'SELECT') a,has_table_privilege('authenticated',oid,'SELECT') b,has_table_privilege('service_role',oid,'UPDATE') u,has_table_privilege('service_role',oid,'DELETE') d from pg_class where oid in ('public.cz_draw_keys'::regclass,'public.cz_draw_events'::regclass)");
 assert.equal(acl.length,2);assert.ok(acl.every(x=>x.relrowsecurity&&!x.a&&!x.b&&!x.u&&!x.d));
 const frozen=checked.find(x=>x.event_key==='freeze');
 await assert.rejects(target.query('update public.cz_b2_parts set parts=parts+1 where cycle_id=$1',[frozen.cycle_id]));
 console.log('COTIZ_DRAW_COMPONENT_ENCRYPTED_FRESH_DB_RESTORE_AND_PROOFS_PASS',count,sha(plain));
}finally{if(target){await target.end();await source.query('drop database '+dbname)}await source.end()}
