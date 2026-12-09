import assert from 'node:assert/strict';
import {connect,readPublishedPolicies} from '../api/postgres-reference.mjs';
import {resolvePolicy,snapshot} from '../domain/domain.mjs';
const db=connect('postgres'),cut='2026-12-03T00:00:00.000Z';
try{
 const policies=await readPublishedPolicies(db,{tenantId:'OBJ',type:'target',asOf:cut});
 const scope={unitId:'root',productId:'P'};
 const result=resolvePolicy(policies,{tenantId:'OBJ',type:'target',scope,asOf:cut});
 assert.equal(result.status,'RESOLVED');
 assert.equal(result.policy.payload.target,6);
 assert.equal(result.policy.validTo,'2026-12-03T00:00:00.001Z');
 assert.equal(snapshot(result.policy,{actual:3},cut).result.achievementBps,'5000');
 const next='2026-12-03T00:00:00.001Z';
 assert.equal(resolvePolicy(policies,{tenantId:'OBJ',type:'target',scope,asOf:next}).status,'CONFIGURATION_REQUIRED');
 const later=await readPublishedPolicies(db,{tenantId:'OBJ',type:'target',asOf:next});
 assert.equal(resolvePolicy(later,{tenantId:'OBJ',type:'target',scope,asOf:next}).status,'CONFIGURATION_REQUIRED');
 console.log('NAXA360_OBJECTIVE_READ_BOUNDARY_PASS');
}finally{db.close()}
