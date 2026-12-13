import{createHash}from'node:crypto';
export async function captureCredit(db,deviceToken,p,{restricted=false}={}){
 if(typeof deviceToken!=='string'||!/^[0-9a-f]{64}$/.test(deviceToken)||!p||!['mtn_momo','orange_money'].includes(p.channel)||p.direction!=='merchant_credit'||p.success!==true||p.sender_origin_id!==(p.channel==='mtn_momo'?'MobileMoney':'OrangeMoney'))throw Error('INVALID_CAPTURE');
 const tokenHash=createHash('sha256').update(deviceToken).digest('hex');
 const q=await db.query(restricted?'select bootik_merchant_private.capture_credit($1,$2,$3,$4,$5,$6,$7) as id':'select bootik.bk_capture_credit($1,$2,$3,$4,$5,$6,$7) as id',[tokenHash,p.channel,p.reference,p.amount_fcfa,p.destination,p.provider_at,p.evidence_sha]);
 return q.rows[0].id;
}
export async function reconcilePending(db,{restricted=false}={}){
 if(restricted){const r=await db.query('select bootik_merchant_private.reconcile_pending() as count');const n=r.rows[0]?.count;if(!Number.isSafeInteger(n)||n<0||n>100)throw Error('BOOTIK_RECONCILIATION_RESPONSE_INVALID');return n;}
 const q=await db.query("select i.id from bootik.bk_payment_intents i join bootik.bk_payer_proofs d on d.intent_id=i.id join bootik.bk_merchant_proofs c on c.channel=d.channel and c.reference=d.reference where i.state='awaiting_verification' and i.expires_at+interval '24 hours'>now() and c.amount_fcfa=d.amount_fcfa and c.destination=d.destination and c.evidence_sha<>d.evidence_sha and abs(extract(epoch from(c.provider_at-d.provider_at)))<=1800 order by i.created_at limit 100");
 let count=0;for(const row of q.rows){const r=await db.query('select bootik.bk_reconcile_subscription($1) as id',[row.id]);if(r.rows[0].id)count++}return count;
}

// Caller authenticates a trusted billing adapter independently of merchant capture.
export async function confirmRefund(db,p){
 if(!p||p.app_id!=='BOOTIK'||p.direction!=='verified_refund'||p.success!==true||!Number.isSafeInteger(p.amount_fcfa)||p.amount_fcfa<=0)throw Error('REFUND_INVALID');
 const q=await db.query('select bootik.bk_confirm_refund($1,$2,$3,$4,$5,$6,$7) as id',[p.intent_id,p.channel,p.original_reference,p.refund_reference,p.amount_fcfa,p.provider_at,p.evidence_sha]);return q.rows[0].id;
}

export function paymentServiceMode(env){
 const mode=env.BOOTIK_PAYMENT_SERVICE_MODE||'merchant';
 const payment=env.BOOTIK_PAYMENT_DATABASE_URL,refund=env.BOOTIK_REFUND_DATABASE_URL,token=env.BOOTIK_BILLING_EVENT_TOKEN;
 if(mode==='merchant'&&payment&&!refund&&!token)return {mode,url:payment};
 if(mode==='refund'&&refund&&!payment&&typeof token==='string'&&token.length>=32)return {mode,url:refund,token};
 throw Error('BOOTIK_PAYMENT_SERVICE_CONFIGURATION_INVALID');
}
export async function verifyMerchantGateway(db){
 const r=await db.query(`select r.rolcanlogin and not (r.rolsuper or r.rolbypassrls or r.rolcreaterole or r.rolcreatedb or r.rolreplication)
  and pg_has_role(current_user,'bootik_merchant_gateway','USAGE')
  and not pg_has_role(current_user,'bootik_payment_runtime','MEMBER')
  and not pg_has_role(current_user,'bootik_refund_runtime','MEMBER')
  and not has_schema_privilege(current_user,'bootik','USAGE')
  and not has_table_privilege(current_user,(select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relname='bk_paid_periods'),'INSERT')
  and not has_any_column_privilege(current_user,(select c.oid from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='bootik' and c.relname='bk_payment_intents'),'UPDATE')
  and has_function_privilege(current_user,'bootik_merchant_private.capture_credit(text,text,text,bigint,text,timestamptz,text)','EXECUTE')
  and has_function_privilege(current_user,'bootik_merchant_private.reconcile_pending()','EXECUTE') as allowed
 from pg_catalog.pg_roles r where r.rolname=current_user`);
 if(r.rows[0]?.allowed!==true)throw Error('BOOTIK_MERCHANT_GATEWAY_PRIVILEGES_INVALID');
}
