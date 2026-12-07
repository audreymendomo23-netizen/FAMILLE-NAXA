// Reference trusted directory. Never expose the directory role or query to a client.
import {connect} from './postgres-reference.mjs';
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
export function createSessionDirectory({role,clock=()=>new Date()}){
 if(!/^n360_session_[a-z0-9_]+$/.test(role)||typeof clock!=='function')throw Error('INVALID_DIRECTORY_CONFIG');
 return async ({subject,sessionId})=>{
  if(!id(subject)||!id(sessionId))return null;
  const now=clock();if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error('INVALID_CLOCK');
  const db=connect(role);
  try{
   await db.query("set statement_timeout='5s'");
   return await db.json("select coalesce((select json_build_object('subject',subject_id,'sessionId',session_id,'tenantId',tenant_id,'deviceId',device_id,'active',active) from naxa360_ref.identity_session where subject_id="+lit(subject)+" and session_id="+lit(sessionId)+" and active and expires_at>"+lit(now.toISOString())+"::timestamptz),'null'::json)");
  }finally{db.close();}
 };
}
