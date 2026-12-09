import {projectP04Status} from './duo-p04-status.mjs';
// Host-injected read-only per-kind readers; never accept rows from a browser.
// Source readers must enforce actor and site authorization before retrieving records.
export function createP04StatusSource({readers,clock=Date.now}={}){
 if(!readers||typeof readers!=='object')throw Error('READERS_REQUIRED');
 return async ({scope,session}={})=>{
  if(!scope||!session||scope.appId!==session.appId||scope.organizationId!==session.organizationId||!session.siteIds?.includes(scope.siteId)||projectP04Status({session,siteId:scope.siteId,rows:[],now:clock()})===null)throw Error('SCOPE');
  const rows=[];
  for(const permission of new Set(session.permissions)){
   if(!permission.startsWith('p04.read.'))continue;
   const kind=permission.slice(9),reader=Object.hasOwn(readers,kind)?readers[kind]:null;
   if(typeof reader!=='function')continue;
   const found=await reader({scope,actorId:session.userId,deviceId:session.deviceId});
   if(!Array.isArray(found)||found.length>200||rows.length+found.length>200)throw Error('SOURCE_LIMIT');
   for(const r of found)if(r?.kind===kind)rows.push(r);
  }
  // Keep source scope for second authorization at the HTTP gateway.
  const valid=projectP04Status({session,siteId:scope.siteId,rows,now:clock()});if(!valid)throw Error('SESSION');
  const allowedIds=new Set(valid.map(x=>x.id));return rows.filter(r=>allowedIds.has(r.id)).map(({id,kind,state,updatedAt,appId,organizationId,siteId})=>({id,kind,state,updatedAt,appId,organizationId,siteId}));
 };
}
