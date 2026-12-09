import test from 'node:test';import assert from 'node:assert/strict';
import {knowledgeAccess} from '../src/knowledge-access.mjs';
const eq=assert.equal;
const k={"resource":{"id":"r","sourceRef":"src","licenseRef":"lic","status":"published","humanReviewed":true,"rights":{"verified":true,"expiresAt":200,"read":true,"download":false},"delivery":"external_link","externalRef":"link"},"actor":{"id":"p","appId":"campus237","status":"active","role":"parent"},"action":"read","now":100};
test("licensed external reading free",()=>eq(knowledgeAccess(k).priceXaf,0));
test("external link cannot be downloaded",()=>eq(knowledgeAccess({...k,action:'download',resource:{...k.resource,rights:{...k.resource.rights,download:true}}}).reason,'DOWNLOAD_NOT_LICENSED'));
test("expired rights and unreviewed content denied",()=>{eq(knowledgeAccess({...k,now:200}).status,'denied');eq(knowledgeAccess({...k,resource:{...k.resource,humanReviewed:false}}).status,'denied')});
test("licensed asset download explicitly permitted",()=>eq(knowledgeAccess({...k,action:'download',resource:{...k.resource,delivery:'licensed_asset',assetRef:'asset',rights:{...k.resource.rights,download:true}}}).status,'eligible_for_server_access'));
