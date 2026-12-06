import test from 'node:test';
import assert from 'node:assert/strict';
import { isCampusScopedEvent } from '../src/scope.mjs';
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const session = {appId:'campus237',organizationId:id(1),actorId:id(2),deviceId:id(3),locationIds:[id(4)]};
const event = {...session,locationId:id(4)};
test('matching application, organization, actor, device, site',()=>assert.equal(isCampusScopedEvent(event,session),true));
test('reject cross-app and cross-organization',()=>{assert.equal(isCampusScopedEvent({...event,appId:'kiosko'},session),false);assert.equal(isCampusScopedEvent({...event,organizationId:id(5)},session),false)});
test('reject foreign actor/device/site and missing scope',()=>{for(const key of ['actorId','deviceId','locationId'])assert.equal(isCampusScopedEvent({...event,[key]:id(8)},session),false);assert.equal(isCampusScopedEvent(event,{...session,locationIds:[]}),false);assert.equal(isCampusScopedEvent(null,session),false);assert.equal(isCampusScopedEvent({...event,locationId:undefined},session),false)});
