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
 const reducer=/^field\./.test(command.kind)?applyField:/^launch\./.test(command.kind)?applyLaunch:/^(experiment|case|care|expert|grant|consult|coach|resource|study)\./.test(command.kind)?applyStudio:/^(boundary|batch|cold|equipment)\./.test(command.kind)?applySupply:/^(herd|pond|fish|group|member|pledge|job|application|learning)\./.test(command.kind)?applySectors:/^(input|plan)\./.test(command.kind)?applyOperations:/^(offer|order)\./.test(command.kind)?applyMarket:applyFarm;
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
