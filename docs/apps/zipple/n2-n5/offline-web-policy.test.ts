import {test} from "node:test";
import assert from "node:assert/strict";
import {guestDraftScope,publicMenuProjection,cleanGuestDraft,readGuestDraft,writeGuestDraft,readGuestPending,markGuestPending,clearGuestPending,GUEST_DRAFT_TTL} from "../../../../apps/web/zipple/src/guest-offline";
function storage():Storage{const m=new Map<string,string>();return {get length(){return m.size},clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,v)},removeItem:k=>{m.delete(k)}}}
const menu={site_id:"private-site",table_session_id:"private-table-session",table_label:"private-table",guest_token:"private-token",space:"restaurant",channel:"table",site_name:"Demo",menu:[{id:"item",name:"Poulet",price_xaf:2500,available:true,category:"Plats",groups:[{id:"g",name:"Base",required:true,options:[{component_id:"o",name:"Riz",available:true,delta_xaf:200,token:"private-token"}]}]}]};
test("guest cache retains only public catalogue and valid basket, scope is hashed and expires",async()=>{
 const s=storage(),now=Date.now(),qr="a".repeat(64),scope=await guestDraftScope(qr,false,"restaurant"),other=await guestDraftScope("b".repeat(64),false,"restaurant");
 assert.notEqual(scope,other);assert.ok(!scope.includes(qr));assert.notEqual(await guestDraftScope("",true,"restaurant"),await guestDraftScope("",true,"snack_bar"));
 writeGuestDraft(scope,menu,{item:2},{item:{g:"o"}},now,s);
 const serialized=s.getItem(scope)!;assert.doesNotMatch(serialized,/private-|guest_token|table_session_id|site_id|table_label/);
 const loaded=readGuestDraft(scope,now,s)!;assert.equal(loaded.cart.item,2);assert.equal(loaded.choices.item.g,"o");assert.equal(loaded.menu.menu[0].groups[0].options[0].delta_xaf,200);assert.equal(readGuestDraft(other,now,s),null);
 assert.equal(readGuestDraft(scope,now+GUEST_DRAFT_TTL+1,s),null);
 assert.equal(s.getItem(scope),null);
 const clean=cleanGuestDraft(JSON.parse('{"__proto__":1,"item":2,"bad":1001,"negative":-2}'),{item:{g:"o",bad:"../secret"}});
 assert.deepEqual({...clean.cart},{item:2});assert.deepEqual(clean.choices.item,{g:"o"});
 assert.equal(publicMenuProjection({...menu,space:"wrong"}),null);
});
test("pending submission marker is not automatically cleared or replaced",async()=>{
 const s=storage(),scope=await guestDraftScope("",true,"restaurant");
 assert.equal(readGuestPending(scope,s),false);markGuestPending(scope,"request-1",s);assert.equal(readGuestPending(scope,s),true);
 assert.throws(()=>markGuestPending(scope,"request-2",s));assert.equal(s.getItem(scope+":pending"),"request-1");
 assert.equal(readGuestDraft(scope,Date.now(),s),null);assert.equal(readGuestPending(scope,s),true);clearGuestPending(scope,s);assert.equal(readGuestPending(scope,s),false);
});

test("storage quota failure does not remove a previous draft or silently reserve a submission",async()=>{
 const s=storage(),scope=await guestDraftScope("",true,"restaurant"),now=Date.now();
 writeGuestDraft(scope,menu,{item:1},{},now,s);
 const previous=s.getItem(scope);s.setItem=()=>{throw Error("QUOTA_EXCEEDED")};
 assert.throws(()=>writeGuestDraft(scope,menu,{item:2},{},now,s));
 assert.equal(s.getItem(scope),previous);
 assert.throws(()=>markGuestPending(scope,"request-new",s));
 assert.equal(readGuestPending(scope,s),false);
});
