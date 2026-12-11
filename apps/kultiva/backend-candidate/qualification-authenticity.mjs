// Evidence authenticity layer: verifies actual artifact bytes and a trusted review signature.
 // Never itself grants qualification or deployment. No generated reviewer can be a real reviewer.
import {createHash,createPublicKey,verify} from 'node:crypto';
import {individualQualificationStructure} from './qualification-evidence.mjs';
const hex=(v,n)=>typeof v==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(v);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const reviewBytes=e=>Buffer.from(JSON.stringify(canonical(e)));
export function verifyEvidenceBundle({sha,matrix,entries=[],reviewers=[],readArtifact}={}){
 if(!hex(sha,40)||!Array.isArray(entries)||entries.length>3000||!Array.isArray(reviewers)||typeof readArtifact!=='function')throw Error('EVIDENCE_CONFIG');
 const verified=[],rejected=[];
 for(const [index,row] of entries.entries()){
  try{
   const e=row.evidence;
   if(!e||e.sha!==sha||!hex(e.artifactSha256,64)||e.independentReview!==true||typeof row.signature!=='string'||row.signature.length>2048||!/^[A-Za-z0-9_-]+$/.test(row.signature))throw Error('shape');
   if(!matrix.requirements.some(r=>r.id===e.id)||!['G1','G2','G3','G4','G5','G6'].includes(e.gate))throw Error('scope');
   const matches=reviewers.filter(r=>r.id===e.reviewer&&r.kid===row.kid&&r.active===true&&r.gates?.includes(e.gate)&&r.requirements?.includes(e.id));
   if(matches.length!==1)throw Error('reviewer');
   const k=createPublicKey({key:matches[0].jwk,format:'jwk'}),sig=Buffer.from(row.signature,'base64url');
   if(k.asymmetricKeyType!=='rsa'||k.asymmetricKeyDetails.modulusLength<2048||sig.toString('base64url')!==row.signature||!verify('RSA-SHA256',reviewBytes(e),k,sig))throw Error('signature');
   // Trusted caller resolves hash to bytes, not a caller-provided filesystem path or URL.
   const artifact=readArtifact(e.artifactSha256);
   if(!Buffer.isBuffer(artifact)||!artifact.length||artifact.length>32*1024*1024||createHash('sha256').update(artifact).digest('hex')!==e.artifactSha256)throw Error('artifact');
   verified.push(structuredClone(e));
  }catch(err){rejected.push({index,reason:String(err.message)})}
 }
 const result=individualQualificationStructure({sha,matrix,evidence:verified});
 return {...result,authenticatedEntries:verified.length,rejected,qualificationGranted:false,releaseAuthorized:false};
}
