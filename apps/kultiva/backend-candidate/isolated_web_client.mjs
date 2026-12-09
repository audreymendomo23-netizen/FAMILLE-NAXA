// Actual loopback HTTP request through the Web adapter, invoked from isolated server integration.
import {pushObservation,pullObservations} from '../../web/kultiva/isolated-observation.mjs';
const [base,token,scope,caseId,eventId]=process.argv.slice(2);
const result=await pushObservation(base,token,{scope,caseId,eventId,observedAt:'2026-01-01T00:00:00Z',note:'Web adapter fixture',severity:2});
if(result.state!=='acknowledged')throw Error('missing receipt');
const rows=await pullObservations(base,token,scope,caseId);if(!rows.some(x=>x.id===eventId))throw Error('missing observation after push');console.log('Web client HTTP push/pull PASS');
