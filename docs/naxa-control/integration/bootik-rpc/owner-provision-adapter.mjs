// Isolated candidate: no activation or readiness claim. The caller must use
// existing My NAXA authenticated admin reservation and server-only service RPC.
import {randomBytes,scrypt} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=x=>{if(typeof x!=='string'||!uuid.test(x))throw Error('BOOTIK_PROVISION_INVALID');return x.toLowerCase()};
const clean=(x,min,max)=>{if(typeof x!=='string'||x.trim().length<min||x.trim().length>max)throw Error('BOOTIK_PROVISION_INVALID');return x.trim()};
export async function provisionBootikOwnerRpc({rpc,session,input}){
  const event=id(input.event_id),actor=id(input.central_actor_id),sessionId=id(session);
  const identifier='bk-'+event.replaceAll('-','');
  if(input.identifier!==identifier||!['retailer','distributor'].includes(input.universe))throw Error('BOOTIK_PROVISION_INVALID');
  const p={kind:'organization',organization_id:id(input.organization_id),site_id:id(input.site_id),
    activity_id:id(input.activity_id),central_user_id:id(input.central_user_id),
    universe:input.universe,profile:clean(input.profile,1,60),
    organization_name:clean(input.organization_name,2,160),site_name:clean(input.site_name,2,160),
    activity_name:clean(input.activity_name,2,160),display_name:clean(input.display_name,2,160),identifier};
  // Preserve the exact native BOOTIK scrypt verifier (64-byte output, 16-byte salt).
  const temporary=randomBytes(18).toString('base64url'),salt=randomBytes(16);
  const hash=(await derive(temporary,salt,64)).toString('hex');
  const out=await rpc('bootik_owner_create',{p_event:event,p_actor:actor,p_session:sessionId,p_payload:p,p_salt:salt.toString('hex'),p_hash:hash});
  if(out?.state!=='provisioned'||typeof out.fresh!=='boolean'||out.member_id!==p.central_user_id||
     out.organization_id!==p.organization_id||out.site_id!==p.site_id||out.identifier!==identifier)throw Error('BOOTIK_PROVISION_UNCONFIRMED');
  return {event_id:event,organization_id:p.organization_id,site_id:p.site_id,member_id:p.central_user_id,
    identifier,fresh:out.fresh,...(out.fresh?{temporary_password:temporary,require_password_change:true}:{})};
}
