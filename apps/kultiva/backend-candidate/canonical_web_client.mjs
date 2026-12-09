import {readCanonical,pushCanonical} from '../../web/kultiva/canonical-transport.mjs';
const [base,token,siteId,organizationId,eventId,entityId]=process.argv.slice(2),scope={siteId,organizationId};
const before=await readCanonical(base,token,scope);
const command={id:eventId,entityId,farmId:siteId,kind:'plot.create',expectedVersion:0,payload:{name:'Node fixture',areaM2:20}};
const r=await pushCanonical(base,token,scope,before.revision,command);
const after=await readCanonical(base,token,scope);
if(after.revision!==r.revision||!after.snapshot.plots.some(x=>x.id===entityId))throw Error('client roundtrip');
console.log('AGRICOLTE canonical Web adapter verified replay snapshot PASS');
