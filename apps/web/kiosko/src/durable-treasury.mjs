// Online write-ahead journal, not an offline authorization lease. Reuses authenticated treasury contract and AES-GCM.
import {sealDraft,openDraft} from './treasury-outbox.mjs';
import {treasuryCommand,validateTreasuryReceipt,treasuryOperation} from './treasury-contract.mjs';
const keyOf=s=>[s.orgId,s.appId,s.siteId,s.userId,s.scopeStamp].join(':');
export function recoveryMessage(error){
 const code=error?.message;
 if(code==='40001')return 'Version modifiée. Demande conservée : vérifier avec un responsable avant toute nouvelle opération.';
 if(['22023','23505','42501','P0002'].includes(code))return 'Demande refusée. Historique conservé pour rapprochement ; aucune nouvelle tentative automatique.';
 return 'Réponse non confirmée. Reprendre la même demande, sans modifier ses paramètres.';
}
export async function recoveryScope(scope,cryptoApi=globalThis.crypto){
 treasuryCommand(scope,{eventId:scope.userId,kind:'open',network:null,amount:0,version:0});
 const hash=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode([scope.orgId,scope.appId,scope.siteId,scope.userId].join(':')));
 return {...scope,scopeStamp:Array.from(new Uint8Array(hash).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('')};
}
function dbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open('kiosko-write-ahead-v1',1);r.onupgradeneeded=()=>{r.result.createObjectStore('keys');r.result.createObjectStore('pending',{keyPath:'scopeKey'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('STORAGE_UNAVAILABLE'))})}
async function tx(name,mode,action){const db=await dbOpen();try{return await new Promise((ok,no)=>{const t=db.transaction(name,mode),s=t.objectStore(name);let result;try{action(s,v=>{result=v})}catch(e){t.abort();no(e)}t.oncomplete=()=>ok(result);t.onabort=()=>no(t.error||Error('STORAGE_CONFLICT'));t.onerror=()=>no(t.error)})}finally{db.close()}}
export function indexedRecoveryStore(){return {
 async getKey(id){return tx('keys','readonly',(s,set)=>{const r=s.get(id);r.onsuccess=()=>set(r.result)})},
 async addKey(id,key){return tx('keys','readwrite',s=>s.add(key,id))},
 async get(id){return tx('pending','readonly',(s,set)=>{const r=s.get(id);r.onsuccess=()=>set(r.result)})},
 async add(row){return tx('pending','readwrite',s=>s.add(row))},
 async remove(id,event){return tx('pending','readwrite',(s,set)=>{const r=s.get(id);r.onsuccess=()=>{if(r.result?.eventId===event){s.delete(id);set(true)}else set(false)}})}
}}
export async function createDurableTreasury(scope,invoke,store=indexedRecoveryStore(),cryptoApi=globalThis.crypto){
 if(typeof invoke!=='function')throw Error('GATEWAY_UNAVAILABLE');const s=await recoveryScope(scope,cryptoApi),id=keyOf(s);
 // No storage access for a scope until the server grants read access.
 async function authorized(){const r=await invoke('read_treasury',{p_org:s.orgId,p_app:s.appId,p_site:s.siteId});if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||!Number.isSafeInteger(r.version)||r.version<0)throw Error('ACCESS_DENIED');return r}
 async function key(){let k=await store.getKey(id);if(k)return k;if(await store.get(id))throw Error('KEY_UNAVAILABLE');const proposed=await cryptoApi.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);try{await store.addKey(id,proposed);return proposed}catch{ k=await store.getKey(id);if(!k)throw Error('KEY_UNAVAILABLE');return k}}
 async function pending(){const row=await store.get(id);return row?openDraft(s,row,await key(),cryptoApi):null}
 return Object.freeze({
 async restore(){await authorized();return pending()},
 async stage(command){const current=await authorized();if(current.version!==command.version)throw Error('40001');const row=await sealDraft(s,command,await key(),cryptoApi);await store.add(row);return command},
 async send(expectedEvent){await authorized();const c=await pending();if(!c||c.eventId!==expectedEvent)throw Error('STORAGE_CONFLICT');const p=treasuryCommand(s,c),r=validateTreasuryReceipt(s,p,await invoke(treasuryOperation(p),p));if(!await store.remove(id,c.eventId))throw Error('STORAGE_CONFLICT');return r}
 })
}
