// Read-only LOYABLE native replay. Explicit server mapping; no payment, no invoice generation.
import {connect} from '../api/postgres-reference.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const lit=v=>"convert_from(decode('"+Buffer.from(String(v),'utf8').toString('hex')+"','hex'),'UTF8')";
export async function readLoyableBillingReference({role,tenantId,customerId,productId,observedAt}){
 if(!/^n360_bill_read_[a-z0-9_]+$/.test(role)||![tenantId,customerId,productId].every(id)||!iso(observedAt))throw Error('FORBIDDEN');
 const db=connect(role);try{await db.query("set statement_timeout='10s'");await db.query('begin isolation level repeatable read read only');
 const r=await db.json("select naxa360_ref.read_loyable_billing("+[tenantId,customerId,productId].map(lit).concat(lit(observedAt)+'::timestamptz').join(',')+")");await db.query('commit');return r;
 }finally{db.close()}
}
export function createPortalBillingPort({bindingFor}){
 if(typeof bindingFor!=='function')throw Error('INVALID_SERVER_PORTS');
 return async ctx=>{
 const binding=await bindingFor(ctx);
 if(!binding||!id(binding.productId))return {status:'DATA_UNAVAILABLE'};
 const r=await readLoyableBillingReference({role:binding.role,tenantId:ctx.tenantId,customerId:ctx.partyId,productId:binding.productId,observedAt:ctx.now});
 return r.status==='OK'?r:{status:['SOURCE_CONFLICT','DATA_UNAVAILABLE'].includes(r.status)?r.status:'DATA_UNAVAILABLE'};
 };
}
