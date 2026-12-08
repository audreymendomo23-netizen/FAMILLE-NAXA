// Actual My NAXA Edge provisioning integration, disabled unless explicitly configured.
// This transport is only for issuance, not end-user activation/rotation.
import {createGrilladV2IssueAdapter} from '../../../docs/naxa-control/integration/client-access-reset/grillad-v2-issue-adapter.mjs';

export function createGrilladIssueSqlTransport({query}){
 if(typeof query!=='function')throw Error('V2_ISSUE_SQL_CONFIG');
 return Object.freeze({
  async prepare(x){
   const rows=await query('select naxa_control_private.gr_v2_prepare_scoped($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text,$7::text) as value',[x.actor,x.session,x.requestId,x.userId,x.organizationId,x.nativeLogin,x.stem]);
   return rows.length===1?rows[0].value:null;
  },
  async issueBound(x){
   const rows=await query('select naxa_control_private.gr_v2_issue_scoped($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::text,$7::text) as value',[x.actor,x.session,x.requestId,x.userId,x.organizationId,x.identifier,x.digest]);
   return rows.length===1&&rows[0].value===true;
  }
 });
}
export function configureGrilladV2Issuer({enabled,keyHex,query,crypto=globalThis.crypto}){
 if(enabled!==true)return Object.freeze({});
 if(typeof keyHex!=='string'||!(/^[a-f0-9]{64}$/i.test(keyHex)))throw Error('V2_ISSUE_KEY_CONFIG');
 const key=Uint8Array.from(keyHex.match(/../g),x=>parseInt(x,16));
 const transport=createGrilladIssueSqlTransport({query});
 return Object.freeze({grillad:createGrilladV2IssueAdapter({transport,key,crypto})});
}
