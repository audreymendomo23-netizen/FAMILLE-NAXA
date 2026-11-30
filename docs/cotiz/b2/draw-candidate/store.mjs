// Local candidate event store, single host. No active Supabase migration or official draw.
import {mkdir,readFile,open,link,unlink,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {makeManifest,validateTrust,commitment,checkApproval,validateReceipt,roundTime,makeCertificate,verifyCertificate,checkContest,checkResolution,fetchFixedBeacon} from './protocol.mjs';
const ID=/^[a-f0-9]{32}$/;
const FILE=/^(manifest|organizer|controller|certificate|contest-[a-f0-9]{32}|resolution-[a-f0-9]{32})\.json$/;
const check=(v,c)=>{if(!v)throw Error(c)};
export class DrawStore{
 constructor(root,trust,{clock=Date.now}={}){this.root=resolve(root);this.trust=structuredClone(trust);this.clock=clock}
 dir(cycle){check(typeof cycle==='string'&&ID.test(cycle),'INVALID_CYCLE');return join(this.root,cycle)}
 async get(cycle,file){check(typeof file==='string'&&FILE.test(file),'INVALID_EVENT');try{return JSON.parse(await readFile(join(this.dir(cycle),file),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
 async put(cycle,file,value){
  check(typeof file==='string'&&FILE.test(file),'INVALID_EVENT');
  const dir=this.dir(cycle);await mkdir(dir,{recursive:true,mode:0o700});const temp=join(dir,'.tmp-'+randomUUID());
  const fd=await open(temp,'wx',0o600);
  try{await fd.writeFile(JSON.stringify(value)+'\n');await fd.sync()}finally{await fd.close()}
  try{await link(temp,join(dir,file));const d=await open(dir,'r');try{await d.sync()}finally{await d.close()};return value}
  catch(e){if(e.code!=='EEXIST')throw e;const old=await this.get(cycle,file);check(JSON.stringify(old)===JSON.stringify(value),'IMMUTABLE_CONFLICT');return old}
  finally{await unlink(temp).catch(()=>{})}
 }
 async freeze(input){
  const old=await this.get(input.cycle,'manifest.json');
  if(old){const proposal=makeManifest(input,old.frozenAt,this.trust);check(commitment(proposal)===commitment(old),'IMMUTABLE_CONFLICT');return old}
  const m=makeManifest(input,this.clock(),this.trust);validateTrust(this.trust,m);
  return this.put(m.cycle,'manifest.json',m);
 }
 async manifest(cycle){const m=await this.get(cycle,'manifest.json');check(m,'NOT_FROZEN');validateTrust(this.trust,m);commitment(m);return m}
 async approve(cycle,a){
  const m=await this.manifest(cycle);checkApproval(m,a,this.trust);
  const old=await this.get(cycle,a.role+'.json');if(old){check(JSON.stringify(old)===JSON.stringify(a),'IMMUTABLE_CONFLICT');return old}
  const now=this.clock();check(a.at<=now&&now<=roundTime(m.round)-120000,'APPROVAL_DEADLINE');
  if(a.role==='controller'){const o=await this.get(cycle,'organizer.json');check(o,'ORGANIZER_FIRST');checkApproval(m,o,this.trust);check(o.at<=a.at,'APPROVAL_ORDER')}
  return this.put(cycle,a.role+'.json',a);
 }
 async receipt(cycle){
  const m=await this.manifest(cycle);const approvals=await Promise.all(['organizer','controller'].map(role=>this.get(cycle,role+'.json')));
  check(approvals.every(Boolean),'APPROVALS_INCOMPLETE');return validateReceipt({manifest:m,commitment:commitment(m),approvals},this.trust)
 }
 async finalize(cycle,beacon){
  const old=await this.get(cycle,'certificate.json');
  if(old){await verifyCertificate(old,this.trust);if(beacon)check(JSON.stringify(old.beacon)===JSON.stringify(beacon),'IMMUTABLE_CONFLICT');return old}
  const receipt=await this.receipt(cycle);check(this.clock()>=roundTime(receipt.manifest.round),'ROUND_NOT_AVAILABLE');
  const result=await makeCertificate(receipt,beacon??await fetchFixedBeacon(receipt.manifest.round),this.trust);
  return this.put(cycle,'certificate.json',result);
 }
 async certificate(cycle){const c=await this.get(cycle,'certificate.json');check(c,'NO_RESULT');await verifyCertificate(c,this.trust);return c}
 async contest(cycle,c){
  const result=await this.certificate(cycle),m=result.receipt.manifest;checkContest(m,c,this.trust);check(c.at<=this.clock(),'FUTURE_CONTEST');
  return this.put(cycle,'contest-'+c.actor+'.json',c);
 }
 async resolveContest(cycle,member,r){
  check(typeof member==='string'&&ID.test(member),'INVALID_MEMBER');const result=await this.certificate(cycle),m=result.receipt.manifest;
  const c=await this.get(cycle,'contest-'+member+'.json');check(c,'NO_CONTEST');checkResolution(m,c,r,this.trust);check(r.at<=this.clock(),'FUTURE_RESOLUTION');
  return this.put(cycle,'resolution-'+member+'.json',r);
 }
 async status(cycle){
  const m=await this.manifest(cycle),cert=await this.get(cycle,'certificate.json'),o=await this.get(cycle,'organizer.json'),c=await this.get(cycle,'controller.json');
  const state=cert?'RESULT_PUBLISHED':o&&c?'COMMITTED_WAITING_BEACON':this.clock()>roundTime(m.round)-120000?'EXPIRED_NO_REROLL':'FROZEN_WAITING_APPROVALS';
  const disputes=[];for(const file of (await readdir(this.dir(cycle))).sort())if(/^contest-[a-f0-9]{32}\.json$/.test(file)){const contest=await this.get(cycle,file);const resolution=await this.get(cycle,'resolution-'+contest.actor+'.json');disputes.push({contest,resolution})}
  return {state,commitment:commitment(m),round:m.round,roundTime:roundTime(m.round),disputes,official:false,financialActivity:false};
 }
}
