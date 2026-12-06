import test from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync} from 'node:crypto';
import {provisionBootikOwnerRpc} from './owner-provision-adapter.mjs';
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const input={event_id:uid(1),central_actor_id:uid(2),central_user_id:uid(3),organization_id:uid(4),site_id:uid(5),activity_id:uid(6),identifier:'bk-'+uid(1).replaceAll('-',''),universe:'retailer',profile:'retail',organization_name:'Synthetic company',site_name:'Synthetic site',activity_name:'Synthetic activity',display_name:'Synthetic owner'};
const result={state:'provisioned',fresh:true,member_id:input.central_user_id,organization_id:input.organization_id,site_id:input.site_id,identifier:input.identifier};
test('native scrypt and exact server-only RPC arguments',async()=>{
 let call;
 const r=await provisionBootikOwnerRpc({session:uid(7),input,rpc:async(name,args)=>{call={name,args};return result}});
 assert.equal(call.name,'bootik_owner_create');
 assert.equal(call.args.p_session,uid(7));
 assert.equal(call.args.p_actor,input.central_actor_id);
 assert.equal(call.args.p_event,input.event_id);
 assert.equal(call.args.p_payload.kind,'organization');
 assert.equal(call.args.p_payload.identifier,input.identifier);
 assert.match(call.args.p_salt,/^[0-9a-f]{32}$/);
 assert.equal(call.args.p_hash,scryptSync(r.temporary_password,Buffer.from(call.args.p_salt,'hex'),64).toString('hex'));
 assert.match(r.temporary_password,/^[\w-]{24}$/);
 assert.equal(r.require_password_change,true);
 assert.equal(JSON.stringify(call).includes(r.temporary_password),false);
});
test('replay never returns a newly generated temporary password',async()=>{
 const r=await provisionBootikOwnerRpc({session:uid(7),input,rpc:async()=>({...result,fresh:false})});
 assert.equal(r.fresh,false);assert.equal(r.temporary_password,undefined);
});
test('invalid input is refused before RPC',async()=>{
 for(const changes of [{identifier:'wrong'},{universe:'unknown'},{site_id:'not-uuid'},{display_name:' '}])
 await assert.rejects(provisionBootikOwnerRpc({session:uid(7),input:{...input,...changes},rpc:async()=>assert.fail('RPC called')}),/BOOTIK_PROVISION_INVALID/);
});
test('mismatched native result and unknown status fail closed',async()=>{
 for(const changes of [{member_id:uid(9)},{site_id:uid(9)},{organization_id:uid(9)},{identifier:'wrong'},{fresh:null},{state:'denied'}])
 await assert.rejects(provisionBootikOwnerRpc({session:uid(7),input,rpc:async()=>({...result,...changes})}),/BOOTIK_PROVISION_UNCONFIRMED/);
});
test('provider exception does not return a credential',async()=>{
 await assert.rejects(provisionBootikOwnerRpc({session:uid(7),input,rpc:async()=>{throw Error('unavailable')}}),/unavailable/);
});
