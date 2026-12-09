// Read-only P04 workflow status contract. No amounts, names, document bytes, credentials or arbitrary strings.
const allowed={'naxa-hotel':['folio','invoice','loyalty','event','group'],'campus237':['portfolio','transfer','gate','bus','recovery','community']};
const states=new Set(['pending','committed','review_required','cancelled','expired','unavailable']);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export function projectP04Status({session,siteId,rows,now=Date.now()}={}){
 if(!session||!Object.hasOwn(allowed,session.appId)||session.status!=='active'||session.deviceActive!==true||!uuid(session.organizationId)||!uuid(session.userId)||!uuid(session.deviceId)||!uuid(siteId)||!session.siteIds?.includes(siteId)||!Array.isArray(session.permissions)||!Number.isSafeInteger(now)||!Number.isSafeInteger(session.expiresAt)||session.expiresAt<=now||!Array.isArray(rows)||rows.length>200)return null;
 const counts=new Map();for(const r of rows)counts.set(r?.id,(counts.get(r?.id)??0)+1);
 return rows.filter(r=>uuid(r?.id)&&counts.get(r.id)===1&&r.appId===session.appId&&r.organizationId===session.organizationId&&r.siteId===siteId&&allowed[session.appId].includes(r.kind)&&session.permissions.includes('p04.read.'+r.kind)&&states.has(r.state)&&Number.isSafeInteger(r.updatedAt)&&r.updatedAt>=0&&r.updatedAt<=now).map(({id,kind,state,updatedAt})=>({id,kind,state,updatedAt}));
}
