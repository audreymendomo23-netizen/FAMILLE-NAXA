// Dedicated worker query callbacks; no credentials, role grants or exposed RPC.
// Reuses the recovered engine's exact contract. Bound SQL parameters, never interpolated values.
export function createKioskoIdentitySqlAdapters({issuerQuery,activatorQuery}){
 if(typeof issuerQuery!=='function'||typeof activatorQuery!=='function')throw Error('IDENTITY_SQL_CONFIG');
 const value=async(q,sql,args)=>{const rows=await q(sql,args);return rows.length===1?rows[0].value:null};
 const issuer=(fn,types,args)=>value(issuerQuery,'select kiosko_private.'+fn+'('+types.map((t,i)=>'$'+(i+1)+'::'+t).join(',')+') as value',args);
 const activator=(fn,types,args)=>value(activatorQuery,'select kiosko_private.'+fn+'('+types.map((t,i)=>'$'+(i+1)+'::'+t).join(',')+') as value',args);
 return {transport:{
 verifyIssuer:x=>issuer('identity_issuer',['uuid','uuid','uuid'],[x.actor,x.session,x.requestId]),
 prepare:x=>issuer('identity_prepare',['uuid','uuid','uuid','text'],[x.actor,x.session,x.requestId,x.stem])
 },store:{
 issue:async x=>({ok:x.app==='kiosko'&&x.ttl===600&&x.attempts===5&&await issuer('identity_issue',['uuid','uuid','uuid','uuid','uuid','text','text'],[x.actor.id,x.actor.session,x.pending.requestId,x.pending.userId,x.pending.organizationId,x.pending.identifier,x.digest])===true}),
 exchange:async x=>({ok:x.app==='kiosko'&&x.ttl===300&&await activator('identity_exchange',['text','text','text'],[x.identifier,x.codeDigest,x.ticketDigest])===true}),
 reserve:x=>x.app==='kiosko'?activator('identity_reserve',['text','text'],[x.ticketDigest,x.identifier]):null,
 finish:x=>x.app==='kiosko'?activator('identity_finish',['uuid'],[x.reserved.operation]):false,
 uncertain:x=>x.app==='kiosko'?activator('identity_review',['uuid'],[x.reserved.operation]):false
 }};
}
