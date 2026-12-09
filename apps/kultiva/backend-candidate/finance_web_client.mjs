import {pushFinance,pullFinance} from '../../web/kultiva/finance-transport.mjs';
const [base,token,organizationId,siteId,eventId,entryId]=process.argv.slice(2);
const scope={organizationId,siteId},event={eventId,entryId,expectedVersion:0,command:{kind:'record',date:'2026-12-01',nature:'income',amountXaf:2500,reference:'Node fixture'}};
const a=await pushFinance(base,token,scope,event),b=await pushFinance(base,token,scope,event);
if(a.sequence!==b.sequence||a.posted!==false)throw Error('replay');
const p=await pullFinance(base,token,scope);if(p.events.length!==1||p.events[0].receipt.eventId!==eventId)throw Error('pull');
const next=await pullFinance(base,token,scope,p.next);if(next.events.length!==0)throw Error('cursor');
console.log('AGRICOLTE finance Web HTTP push/replay/pull PASS');
