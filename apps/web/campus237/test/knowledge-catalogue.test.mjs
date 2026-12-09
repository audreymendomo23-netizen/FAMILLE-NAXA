import test from 'node:test';import assert from 'node:assert/strict';import {knowledgeCatalogueCore,knowledgeCatalogue} from '../src/knowledge-catalogue.mjs';
const eq=assert.equal;const x={"resources":[{"id":"r","title":"Algebra","subject":"math","sourceRef":"src","licenseRef":"lic","status":"published","humanReviewed":true,"rights":{"verified":true,"expiresAt":200,"read":true,"download":false},"delivery":"external_link","externalRef":"link"}],"criteria":{"subject":"math"},"actor":{"appId":"campus237","id":"p","status":"active","role":"parent"},"now":100};
const access=({resource,action})=>({status:resource.rights.read&&(action==='read'||resource.rights.download)?'eligible_for_server_access':'denied'});
test("catalogue filtered",()=>(x=>eq(knowledgeCatalogueCore(x,access).items.length,1))(x));
test("download restriction retained",()=>(x=>eq(knowledgeCatalogueCore(x,access).items[0].downloadAllowed,false))(x));
test("nonmatching subject excluded",()=>(x=>eq(knowledgeCatalogueCore({...x,criteria:{subject:'history'}},access).items.length,0))(x));
test('real licence engine excludes expired rights and downloads',()=>{assert.equal(knowledgeCatalogue(x).items[0].downloadAllowed,false);assert.equal(knowledgeCatalogue({...x,now:200}).items.length,0)});
