// Server-side release-controller contract. Does not deploy, and is not an HTTP endpoint.
// Probes must be supplied by a trusted release controller reading actual qualified evidence.
// The controller must verify artifact provenance; self-declared client JSON is not proof.
export const DUO_RELEASE_REQUIREMENTS=Object.freeze({
 V01:'hosted',V02:'hosted',V03:'hosted',V04:'hosted',V05:'hosted',V06:'hosted',V07:'hosted',V08:'physical',V09:'physical'
});
const apps=Object.freeze(['naxa-hotel','campus237']);
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
export async function evaluateDuoIntegralRelease({revision,environmentId,probe,now=Date.now}={}){
 if(!sha(revision)||typeof environmentId!=='string'||!environmentId.trim()||typeof probe!=='function'||typeof now!=='function')throw Error('RELEASE_CONFIGURATION');
 const checkedAt=now();
 if(!Number.isSafeInteger(checkedAt)||checkedAt<0)throw Error('RELEASE_CLOCK');
 const results=await Promise.all(apps.flatMap(appId=>Object.entries(DUO_RELEASE_REQUIREMENTS).map(async([id,qualification])=>{
  try{
   const r=await probe({appId,id,revision,environmentId,qualification});
   const valid=r?.appId===appId&&r.id===id&&r.revision===revision&&r.environmentId===environmentId&&r.qualification===qualification&&r.status==='passed'&&r.synthetic===false&&r.verified===true&&typeof r.proofRef==='string'&&r.proofRef.trim().length>0&&Number.isSafeInteger(r.endedAt)&&r.endedAt<=checkedAt&&Number.isSafeInteger(r.startedAt)&&r.startedAt>=0&&r.endedAt>=r.startedAt&&(id!=='V08'||r.endedAt-r.startedAt>=72*60*60*1000);
   return {appId,id,qualification,status:valid?'passed':'blocked'};
  }catch{return {appId,id,qualification,status:'blocked'}}
 })));
 const complete=results.every(x=>x.status==='passed');
 return {status:complete?'eligible_for_release_review':'blocked',partialReleaseAllowed:false,productionActivated:false,results,checkedAt};
}
