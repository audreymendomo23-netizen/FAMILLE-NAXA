// N0 pure policy fixture, not connected to real identities or payments.
export function quote(rooms){if(!Number.isSafeInteger(rooms)||rooms<0||!Number.isSafeInteger(rooms*1000))throw new Error('invalid quantity');return rooms*1000;}
export function workspaceAccess(c,action){if(c.sameApp!==true||c.sameOrg!==true)return false;if(c.role==='tenant')return c.ownDossier===true&&['read-own','report-incident'].includes(action);if(c.role!=='owner')return false;return action==='renew'||(action==='manage'&&c.active===true);}
export function rewards(referrer,events){return Math.floor(new Set(events.filter(e=>typeof e.id==='string'&&e.id&&e.id!==referrer&&e.verified===true&&e.first===true).map(e=>e.id)).size/3);}
export function receiptKind(confirmed,allocated,due){if(!Number.isSafeInteger(allocated)||!Number.isSafeInteger(due)||allocated<0||due<=0||allocated>due)throw new Error('invalid allocation');return confirmed!==true||allocated===0?'none':allocated===due?'receipt-and-quittance':'receipt';}
