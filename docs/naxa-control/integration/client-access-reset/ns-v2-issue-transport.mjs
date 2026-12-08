// Private candidate only. The caller supplies a privileged, parameterized database transport.
export function createNsV2IssueTransport({callPrivate}){
 if(typeof callPrivate!=='function')throw Error('NS_V2_TRANSPORT_CONFIG');
 return Object.freeze({
  async prepare(x){
   if(x?.app!=='naxa-services')return null;
   return await callPrivate('ns_v2_prepare',[x.actor,x.session,x.requestId,x.centralUserId,x.organizationId,x.nativeLogin,x.stem]);
  },
  async issueBound(x){
   if(x?.app!=='naxa-services')return false;
   return await callPrivate('ns_v2_issue_bound',[x.actor,x.session,x.requestId,x.centralUserId,x.organizationId,x.nativeLogin,x.nativeAccountId,x.identifier,x.digest])===true;
  }
 });
}
