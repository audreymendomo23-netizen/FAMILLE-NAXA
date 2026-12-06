// Server-only adapter. The accepted statements are exact strings in the
// immutable catalog; no request-provided SQL is sent to PostgreSQL.
export function createFixedRpcPool({role,catalog,url,service,fetcher=fetch}){
 if(!['runtime','security'].includes(role)||typeof service!=='string'||!service||new URL(url).origin!=='https://idupfjbkwjcavyisxteo.supabase.co')throw Error('BOOTIK_RPC_CONFIG');
 const entries=new Map(catalog.queries.filter(e=>e.role===role).map(e=>[e.q,e]));
 return {async query(q,params=[]){
  const e=entries.get(q);
  if(!e||!Array.isArray(params)||params.length!==e.types.length||!/^bk_r\d{3}$/.test(e.id))throw Error('BOOTIK_RPC_UNKNOWN_OPERATION');
  const body=Object.fromEntries(e.types.map((t,i)=>{
   let value=params[i]??null;
   if(value!==null&&t==='jsonb'&&typeof value==='string')value=JSON.parse(value);
   if(value!==null&&['bigint','numeric'].includes(t))value=String(value);
   return ['p'+(i+1),value];
  }));
  const res=await fetcher(url.replace(/\/$/,'')+'/rest/v1/rpc/bootik_rpc_'+e.id,{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('BOOTIK_RPC_REJECTED');
  const rows=await res.json();
  if(!Array.isArray(rows)||rows.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('BOOTIK_RPC_RESPONSE');
  for(const row of rows)for(const [k,t] of Object.entries(e.columns??{})){
   if(row[k]!==null&&row[k]!==undefined&&/^timestamp(?:\(\d+\))? (with|without) time zone$/.test(t)){
    const d=new Date(row[k]);if(!Number.isFinite(d.getTime()))throw Error('BOOTIK_RPC_RESPONSE');row[k]=d;
   }
  }
  return {rows};
 }};
}
