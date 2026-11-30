// RFC 3161 timestamp verification; trust comes from server configuration, never the response.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {VERSION,validateReceipt,roundTime,sha} from './protocol.mjs';
const exec=promisify(execFile);
const check=(v,c)=>{if(!v)throw Error(c)};
const openssl=async(args,extraEnv={})=>exec('openssl',args,{timeout:10000,maxBuffer:1024*1024,env:{...process.env,LC_ALL:'C',TZ:'UTC',...extraEnv}});
async function temp(fn){const d=await mkdtemp(join(tmpdir(),'cotiz-ts-'));try{return await fn(d)}finally{await rm(d,{recursive:true,force:true})}}
export function anchorBytes(receipt,trust){
 validateReceipt(receipt,trust);
 return Buffer.from(JSON.stringify([VERSION,'RFC3161-ANCHOR',receipt.commitment,receipt.approvals.map(a=>[a.role,a.actor,a.at,a.signature])]),'utf8');
}
export async function timestampRequest(receipt,trust){
 const data=anchorBytes(receipt,trust);
 return temp(async d=>{const path=join(d,'data'),out=join(d,'request.tsq');await writeFile(path,data,{mode:0o600});await openssl(['ts','-query','-data',path,'-sha256','-cert','-out',out]);return readFile(out)});
}
export async function verifyTimestamp(receipt,trust,der,caPem){
 const data=anchorBytes(receipt,trust);
 check(Buffer.isBuffer(der)&&der.length>0&&der.length<=256*1024,'TIMESTAMP_INVALID');
 check(typeof caPem==='string'&&caPem.includes('-----BEGIN CERTIFICATE-----')&&caPem.length<128*1024,'TIMESTAMP_TRUST_UNCONFIGURED');
 return temp(async d=>{
  const path=join(d,'data'),reply=join(d,'response.tsr'),ca=join(d,'trust.pem'),empty=join(d,'empty-trust');await mkdir(empty,{mode:0o700});
  await Promise.all([writeFile(path,data,{mode:0o600}),writeFile(reply,der,{mode:0o600}),writeFile(ca,caPem,{mode:0o600})]);
  let output;
  try{
   await openssl(['ts','-verify','-data',path,'-in',reply,'-CAfile',ca,'-CApath',empty],{SSL_CERT_FILE:ca,SSL_CERT_DIR:empty});
   output=(await openssl(['ts','-reply','-in',reply,'-text'])).stdout;
  }catch{throw Error('TIMESTAMP_SIGNATURE_OR_IMPRINT_INVALID')}
  const stamp=output.match(/^Time stamp:\s*(.+)$/m)?.[1],status=output.match(/^Status:\s*(.+)$/m)?.[1];
  check(stamp&&/Granted\./.test(status||''),'TIMESTAMP_INVALID');
  const at=Date.parse(stamp);check(Number.isFinite(at),'TIMESTAMP_INVALID');
  // OpenSSL text has second precision. Use a full minute guard before the pinned beacon.
  check(at+999>=receipt.approvals[1].at&&at>=receipt.manifest.frozenAt-999&&at<roundTime(receipt.manifest.round)-60000,'TIMESTAMP_OUTSIDE_WINDOW');
  return {format:'RFC3161',at,imprint:sha(data),trustFingerprint:sha(caPem),response:der.toString('base64'),official:false};
 });
}
