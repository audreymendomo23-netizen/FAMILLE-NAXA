import {applyExchange} from './exchange.mjs';
import {applyProduction} from './production.mjs';
import {applyCostAllocation} from './cycle-costs.mjs';
import {applyLearningFlow} from './learning-flow.mjs';
import {applyInputLots} from './input-lots.mjs';
import {applyWorkforce} from './workforce.mjs';
import {applyProcurement} from './procurement.mjs';
import {applyHerdSafety} from './herd-safety.mjs';
import {applyLedger} from './ledger.mjs';
import {initial,applyFarm} from './farm.mjs';
import {applyField} from './field.mjs';
import {applyLaunch} from './launch.mjs';
import {applyStudio} from './studio.mjs';
import {applySupply} from './supply.mjs';
import {applySectors} from './sectors.mjs';
import {applyOperations} from './operations.mjs';
import {applyMarket} from './market.mjs';
import {localJournalAudit} from './sync.mjs';
const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
const equal=(a,b)=>JSON.stringify(ordered(a))===JSON.stringify(ordered(b));
export function reduceLocal(state,command){
 const reducer=/^exchange\./.test(command.kind)?applyExchange:/^production\./.test(command.kind)?applyProduction:/^costallocation\./.test(command.kind)?applyCostAllocation:/^learningflow\./.test(command.kind)?applyLearningFlow:/^inputlot\./.test(command.kind)?applyInputLots:/^workforce\./.test(command.kind)?applyWorkforce:/^procurement\./.test(command.kind)?applyProcurement:/^health\./.test(command.kind)?applyHerdSafety:/^ledger\./.test(command.kind)?applyLedger:/^field\./.test(command.kind)?applyField:/^launch\./.test(command.kind)?applyLaunch:/^(experiment|case|care|expert|grant|consult|coach|resource|study)\./.test(command.kind)?applyStudio:/^(boundary|batch|cold|equipment)\./.test(command.kind)?applySupply:/^(herd|pond|fish|group|member|pledge|job|application|learning)\./.test(command.kind)?applySectors:/^(input|plan)\./.test(command.kind)?applyOperations:/^(offer|order)\./.test(command.kind)?applyMarket:applyFarm;
 return reducer(state,command);
}
// Local recovery verification, not proof of authorship or remote acknowledgement.
export function verifyLocalSnapshot(state){
 try{if(state?.schema!==1||!localJournalAudit(state.outbox).ok||state.outbox.length>10000||JSON.stringify(state).length>8_000_000)return false;
 let r=initial();for(const e of state.outbox){const x=reduceLocal(r,e.command);if(!x.ok||x.duplicate)return false;r=x.state}
 return equal(r,state)}catch{return false}
}
export function createLocalBackup(agriculture,tasks){
 if(!verifyLocalSnapshot(agriculture)||!Array.isArray(tasks)||tasks.length>10000)return null;
 const ids=new Set();for(const t of tasks){if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>120||typeof t.completed!=='boolean'||typeof t.createdAt!=='string'||!Number.isFinite(Date.parse(t.createdAt)))return null;ids.add(t.id)}
 return {format:'agricolte-local-backup-v1',agriculture:JSON.parse(JSON.stringify(agriculture)),tasks:JSON.parse(JSON.stringify(tasks)),remoteConfirmed:false};
}

export function validateLocalBackup(value){
 if(!value||value.format!=='agricolte-local-backup-v1'||value.remoteConfirmed!==false||Object.keys(value).sort().join(',')!=='agriculture,format,remoteConfirmed,tasks')return null;
 const copy=createLocalBackup(value.agriculture,value.tasks);return copy&&equal(copy,value)?copy:null;
}
// Restore two stores atomically; never overwrite a populated or incompatible notebook.
export function restoreEmptyNotebook(db,value){
 const backup=validateLocalBackup(value);if(!backup)return Promise.resolve(false);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('state','readwrite'),os=tx.objectStore('state');
  let conflict=false,agReady=false,tasksReady=false,ag,tasks;
  const check=()=>{if(!agReady||!tasksReady)return;if(!equal(ag??initial(),initial())||!equal(tasks??[],[])){conflict=true;tx.abort();return}
   os.put(backup.agriculture,'agriculture');os.put(backup.tasks,'tasks');
  };
  const a=os.get('agriculture'),t=os.get('tasks');
  a.onsuccess=()=>{ag=a.result;agReady=true;check()};t.onsuccess=()=>{tasks=t.result;tasksReady=true;check()};
  tx.oncomplete=()=>resolve(true);tx.onabort=()=>conflict?resolve(false):reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
