import test from 'node:test';import assert from 'node:assert/strict';
import {prepareRoomTransition as prepare} from '../src/room-operations.mjs';
const room={id:'room',siteId:'site',organizationId:'org',status:'occupied',version:4};
const actor={id:'actor',siteId:'site',organizationId:'org',role:'reception'};
const stay={roomId:'room',siteId:'site',organizationId:'org',status:'checkout_authorized'};
test('checkout proposes dirty room, no local confirmation',()=>{const r=prepare({room,actor,stay,action:'checkout',expectedVersion:4});assert.equal(r.to,'vacant_dirty');assert.equal(r.status,'ready_for_server_transaction')});
test('checkout requires authorized stay and scoped reception',()=>{for(const change of [{stay:null},{actor:{...actor,role:'housekeeping'}},{actor:{...actor,siteId:'other'}},{expectedVersion:3}])assert.notEqual(prepare({room,actor,stay,action:'checkout',expectedVersion:4,...change}).status,'ready_for_server_transaction')});
test('dirty room cannot check in; cleaning allowed for housekeeping',()=>{const dirty={...room,status:'vacant_dirty'};assert.equal(prepare({room:dirty,actor,stay:{...stay,status:'confirmed'},action:'checkin',expectedVersion:4}).status,'rejected');assert.equal(prepare({room:dirty,actor:{...actor,role:'housekeeping'},action:'clean',expectedVersion:4}).to,'vacant_clean')});
test('maintenance requires reason and does not return room directly to sale',()=>{const r={...room,status:'out_of_service'},a={...actor,role:'maintenance'};assert.equal(prepare({room:r,actor:a,action:'unblock',expectedVersion:4}).status,'reason_required');assert.equal(prepare({room:r,actor:a,action:'unblock',reason:'repaired',expectedVersion:4}).to,'vacant_dirty')});
