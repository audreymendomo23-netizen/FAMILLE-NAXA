import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createActivationV2} from './activation-v2.mjs';
function fixture({uncertain=false,allowed=true}={}){
 let row,failed=0,reserved=false,rotation=0,review=false;
 const taken=new Set(['LY-MENDOMO2']);
 const store={
  async issue({pending,digest}){row={identifier:pending.identifier,digest,ticket:null,used:false};return {ok:true}},
  async exchange({identifier,codeDigest,ticketDigest}){
   if(!row||identifier!==row.identifier||row.used||failed>=5)return {ok:false};
   if(codeDigest!==row.digest){failed++;return {ok:false}}
   row.used=true;row.ticket=ticketDigest;return {ok:true};
  },
  async reserve({ticketDigest,identifier}){
   if(!row||row.ticket!==ticketDigest||reserved)return {ok:false};
   if(taken.has(identifier))return {ok:false,error:'IDENTIFIER_UNAVAILABLE'};
   reserved=true;return {ok:true,operation:'native-operation',identifier};
  },
  async finish({reserved,proof}){return reserved.operation===proof.operation&&!uncertain},
  async uncertain(){review=true}
 };
 const adapter={
  async authorizeIssue(actor){return actor==='authorized'?{identifier:'LY-MENDOMO',nativeRef:'fixture'}:null},
  async allowAttempt(){return allowed},
  async passwordAllowed(p){return p!=='password'},
  async rotateAndVerify(operation,p){rotation++;assert.equal(p,'motdepasse');return {verified:true,operation:operation.operation}}
 };
 const api=createActivationV2({store,adapters:{loyable:adapter},key:webcrypto.getRandomValues(new Uint8Array(32)),crypto:webcrypto});
 return {api,stats:()=>({failed,reserved,rotation,review,row})};
}
const fields={identifier:'ly-maya',password:'motdepasse',confirmation:'motdepasse'};
test('authorized code is consumed; only restricted ticket and three fields complete activation',async()=>{
 const {api,stats}=fixture();
 assert.equal((await api.issue({app:'loyable',actor:'unauthorized',request:{}})).ok,false);
 const issued=await api.issue({app:'loyable',actor:'authorized',request:{}});
 assert.match(issued.code,/^[0-9]{6}$/);
 assert.notEqual(stats().row.digest,issued.code);
 const begin=await api.begin({app:'loyable',identifier:issued.identifier,code:issued.code});
 assert.match(begin.ticket,/^[a-f0-9]{64}$/);assert.notEqual(stats().row.ticket,begin.ticket);
 assert.equal((await api.begin({app:'loyable',identifier:issued.identifier,code:issued.code})).ok,false);
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields:{...fields,old_password:issued.code}})).error,'INVALID_SETUP_FIELDS');
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields:{...fields,identifier:'LY-MENDOMO2'}})).error,'IDENTIFIER_UNAVAILABLE');
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields})).ok,true);
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields})).ok,false);
 assert.equal(stats().rotation,1);
});
test('five invalid codes and external throttle fail closed',async()=>{
 const {api,stats}=fixture();
 const issued=await api.issue({app:'loyable',actor:'authorized'});
 const bad=issued.code==='000000'?'111111':'000000';
 for(let i=0;i<5;i++)assert.equal((await api.begin({app:'loyable',identifier:issued.identifier,code:bad})).ok,false);
 assert.equal(stats().failed,5);
 assert.equal((await api.begin({app:'loyable',identifier:issued.identifier,code:issued.code})).ok,false);
 const blocked=fixture({allowed:false}),other=await blocked.api.issue({app:'loyable',actor:'authorized'});
 assert.equal((await blocked.api.begin({app:'loyable',identifier:other.identifier,code:other.code})).ok,false);
 assert.equal(blocked.stats().failed,0);
});
test('uncertain native commit stays in review, never falsely reports active',async()=>{
 const {api,stats}=fixture({uncertain:true});
 const issued=await api.issue({app:'loyable',actor:'authorized'});
 const begin=await api.begin({app:'loyable',identifier:issued.identifier,code:issued.code});
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields})).error,'ACTIVATION_REVIEW_REQUIRED');
 assert.equal(stats().review,true);
 assert.equal((await api.complete({app:'loyable',ticket:begin.ticket,fields})).ok,false);
 assert.equal(stats().rotation,1);
});
