import {test} from 'node:test';
import {createNsPrivateRecordingStorage} from './naxa-services-recording-storage.mjs';
async function storageRecipe(){
 const assert=x=>{if(!x)throw Error("ASSERTION_FAILED");};
 const reject=async f=>{let caught=false;try{await f()}catch{caught=true;}assert(caught);};
 const id="70000000-0000-4000-8000-000000000105",requestId="70000000-0000-4000-8000-000000000106";
 const bytes=new Uint8Array(1000);bytes.set([79,103,103,83]);
 const sha="a".repeat(64),row={meetingId:id,requestId,bytes:1000,sha256:sha};
 let isPublic=false,stored=null,calls=0,upsert;
 const fakeFetch=async(path,opt)=>{
  calls++;
  if(path.endsWith("/bucket/ns-meeting-recordings"))return {ok:true,json:async()=>({public:isPublic})};
  if(opt.method==="POST"){upsert=opt.headers["x-upsert"];stored=opt.body.slice();return {ok:true};}
  const value=stored;let done=false;
  return {ok:true,body:{getReader:()=>({read:async()=>done?{done:true}:(done=true,{done:false,value}),cancel:async()=>{},releaseLock(){}})}};
 };
 const storage=createNsPrivateRecordingStorage({supabaseUrl:"https://fixture.supabase.co",serviceKey:"fixture-not-secret",fetcher:fakeFetch,digest:async b=>b[4]===0?sha:"b".repeat(64),deadline:()=>undefined});
 assert((await storage.put(row,bytes)).verified&&upsert==="false");
 assert((await storage.read(row,async()=>true)).length===1000);
 const before=calls;await reject(()=>storage.read(row,async()=>false));assert(calls===before);
 let checked=0;await reject(()=>storage.read(row,async()=>++checked===1));
 isPublic=true;await reject(()=>storage.read(row,async()=>true));isPublic=false;
 stored[4]=1;await reject(()=>storage.read(row,async()=>true));stored[4]=0;
 stored=new Uint8Array(1001);await reject(()=>storage.read(row,async()=>true));
 await reject(()=>storage.put({...row,requestId:"../foreign"},bytes));
 await reject(()=>storage.put({...row,sha256:"b".repeat(64)},bytes));
 return 9;
}
test('private storage adapter, synthetic bytes and provider double',async()=>{await storageRecipe();});
