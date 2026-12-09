import {readCanonical,pushCanonical} from '../../web/kultiva/canonical-transport.mjs';
const [base,token,siteId,organizationId,eventId,entityId]=process.argv.slice(2),scope={siteId,organizationId};
const before=await readCanonical(base,token,scope);
const command={id:eventId,entityId,farmId:siteId,kind:'plot.create',expectedVersion:0,payload:{name:'Node fixture',areaM2:20}};
const r=await pushCanonical(base,token,scope,before.revision,command);
const after=await readCanonical(base,token,scope);
if(after.revision!==r.revision||!after.snapshot.plots.some(x=>x.id===entityId))throw Error('client roundtrip');
console.log('AGRICOLTE canonical Web adapter verified replay snapshot PASS');

import {executeCanonicalSync} from '../../web/kultiva/canonical-sync.mjs';
const actorId='20000000-0000-4000-8000-000000000001';let saved=null;
const store={load:async()=>saved,save:async(expected,next)=>{if((saved?.generation??0)!==expected)return false;saved=next;return true;}};
const args={base,token,scope,actorId,preflight:{ready:true,commands:[command],unsupported:[]},knownRevision:before.revision,confirm:true,store};
const review=await executeCanonicalSync(args);if(review.state!=='review_required'||saved)throw Error('explicit rebase required');
const recovered=await executeCanonicalSync({...args,allowRebase:true});if(recovered.state!=='confirmed'||saved?.receipts.length!==1||saved.receipts[0].receipt.revision!==r.revision)throw Error('recover lost response');
const repeated=await executeCanonicalSync({...args,allowRebase:true});if(repeated.checkpoint.generation!==1)throw Error('duplicate checkpoint');
console.log('AGRICOLTE canonical lost-response receipt recovery and explicit rebase PASS');
