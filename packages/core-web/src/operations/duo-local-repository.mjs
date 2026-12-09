import {DatabaseSync} from 'node:sqlite';
import {projectDuoTransition as project} from './duo-project-transition.mjs';
// Qualification only: synthetic records, one connection per file, no production identity or RLS.
export function openLocalRepository(path,{authorize}={}){
 if(typeof authorize!=='function')throw Error('AUTHORITATIVE_AUTH_REQUIRED');
 const db=new DatabaseSync(path);let busy=false;
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=0;
 CREATE TABLE IF NOT EXISTS aggregates(k TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS intents(k TEXT PRIMARY KEY, body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS commands(k TEXT PRIMARY KEY, body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(k TEXT PRIMARY KEY REFERENCES commands(k), body TEXT NOT NULL);`);
 const key=(x,id)=>JSON.stringify([x.appId,x.organizationId,x.siteId,id]);
 const get=(table,k)=>{const row=db.prepare(`SELECT body FROM ${table} WHERE k=?`).get(k);return row?JSON.parse(row.body):null};
 const insert=(table,k,body)=>db.prepare(`INSERT INTO ${table}(k,body) VALUES(?,?)`).run(k,JSON.stringify(body));
 const guard=()=>{if(busy)throw Error('TRANSACTION_IN_PROGRESS')};
 const scope=(a,b)=>['appId','organizationId','siteId'].every(k=>a[k]===b[k]);
 const version=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;

 return {seedSyntheticAggregate(a){guard();if(!a||!version(a.version)||a.data?.id!==a.id||a.data?.version!==a.version)throw Error('INVALID_FIXTURE');db.prepare('INSERT INTO aggregates(k,version,body) VALUES(?,?,?)').run(key(a,a.id),a.version,JSON.stringify(a))},
 seedSyntheticIntent(i){guard();insert('intents',key(i,i.commandId),i)},
 readSyntheticAggregate(c){guard();return get('aggregates',key(c,c.aggregateId))},
 readSyntheticAudit(c){guard();return get('audit',key(c,c.commandId))},
 close(){guard();db.close()},
 async transaction(run){guard();busy=true;let started=false,active=false,identity=null,authorizedCommand=null;try{db.exec('BEGIN IMMEDIATE');started=true;active=true;
 const check=()=>{if(!active)throw Error('TRANSACTION_EXPIRED')};
 const bound=c=>identity&&authorizedCommand&&scope(c,authorizedCommand)&&c.commandId===authorizedCommand.commandId;
 const tx={async authorize(actor,c){check();const fresh=await authorize(actor,c);check();identity=fresh?.status==='active'&&fresh.userId===actor.userId&&fresh.deviceId===actor.deviceId?actor:null;authorizedCommand=identity?{...c}:null;return fresh},
 async lockCommand(c){check();if(!bound(c))throw Error('AUTH_REQUIRED');const row=get('commands',key(c,c.commandId));if(row&&row.deviceId!==identity.deviceId)throw Error('COMMAND_DEVICE_COLLISION');return row},
 async lockAggregate(c){check();if(!bound(c)||c.aggregateId!==authorizedCommand.aggregateId)throw Error('AUTH_REQUIRED');return get('aggregates',key(c,c.aggregateId))},
 async loadVerifiedIntent(c,actor){check();if(!bound(c)||c.aggregateId!==authorizedCommand.aggregateId||identity.userId!==actor.userId||identity.deviceId!==actor.deviceId)throw Error('AUTH_REQUIRED');return get('intents',key(c,c.commandId))},
 async commitTransition({scope:sc,command,actor,result,version:nextVersion}){check();if(!bound(command)||command.aggregateId!==authorizedCommand.aggregateId||command.action!==authorizedCommand.action||command.expectedVersion!==authorizedCommand.expectedVersion||identity.userId!==actor.userId||identity.deviceId!==actor.deviceId||!scope(sc,command)||sc.commandId!==command.commandId)throw Error('AUTH_REQUIRED');const k=key(command,command.aggregateId),ck=key(command,command.commandId);const current=get('aggregates',k),next=project(current,command,result,nextVersion);const updated=db.prepare('UPDATE aggregates SET version=?,body=? WHERE k=? AND version=?').run(nextVersion,JSON.stringify(next),k,command.expectedVersion);if(updated.changes!==1)throw Error('STALE_AGGREGATE');insert('commands',ck,{actorId:actor.userId,deviceId:actor.deviceId,action:command.action,aggregateId:command.aggregateId,expectedVersion:command.expectedVersion,version:nextVersion});insert('audit',ck,{command,actor,result,version:nextVersion});}};
 const result=await run(tx);active=false;db.exec('COMMIT');started=false;return result;
 }catch(e){active=false;if(started)db.exec('ROLLBACK');throw e}finally{busy=false}}
 };
}
