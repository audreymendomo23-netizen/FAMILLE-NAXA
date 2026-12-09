import {createBusinessPostgres} from '../../../../packages/core-web/src/operations/duo-business-postgres.mjs';
export function createReceptionPostgres(options){
 const base=createBusinessPostgres(options);
 return {transaction(run){return base.transaction(async store=>{
  let ctx=null,bound=null;
  return run({
   async lockAuthorizedReceptionContext(c){const v=await store.bind('reception',c);if(!v)return null;bound=c;const stay=await store.record('stay',c.stayId),room=await store.record('room',c.roomId);if(!stay||!room)return null;
    // All evidence must be constructed by the trusted intent issuer and bound to current versions.
    ctx={...v.context,actor:v.actor,stay,room,authorized:true};
    if(c.action==='checkout'&&(v.context.stayVersion!==c.expectedVersion||v.context.roomVersion!==c.roomVersion))ctx.ledgerComplete=false;
    return ctx;},
   async findCommittedReception(){return store.prior()},
   async commitReceptionPair({command:c,actor,decision,stay,room}){if(!ctx||c.id!==bound.id||actor.id!==ctx.actor.id||actor.deviceId!==ctx.actor.deviceId||stay.id!==c.stayId||room.id!==c.roomId||stay.status!==decision.stayTo||room.status!==decision.roomTo)throw Error('PAIR_SCOPE');
    await store.update('stay',stay,c.expectedVersion);await store.update('room',room,c.roomVersion);await store.commit({stayVersion:stay.version,roomVersion:room.version});await store.effect('audit','reception',decision);return {stayVersion:stay.version,roomVersion:room.version}}
  });
 })}};
}
