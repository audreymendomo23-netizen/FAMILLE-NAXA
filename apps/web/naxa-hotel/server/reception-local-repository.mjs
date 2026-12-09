import {DatabaseSync} from 'node:sqlite';
// Disposable/synthetic qualification only. An authorized server context must be supplied by the harness.
export function openReceptionLab(path,{authorize,failAfterStayWrite=false}={}){
 if(typeof authorize!=='function')throw Error('AUTHORITATIVE_AUTH_REQUIRED');
 const db=new DatabaseSync(path);let busy=false;
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=0;
 CREATE TABLE IF NOT EXISTS reception_rows(k TEXT PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS reception_context(k TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS reception_commits(k TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS reception_audit(k TEXT PRIMARY KEY REFERENCES reception_commits(k),body TEXT NOT NULL);`);
 const key=(c,kind,id)=>JSON.stringify([c.organizationId,c.siteId,kind,id]);
 const get=(table,k)=>{const row=db.prepare('SELECT body FROM '+table+' WHERE k=?').get(k);return row?JSON.parse(row.body):null};
 const insert=(table,k,x)=>db.prepare('INSERT INTO '+table+'(k,body) VALUES(?,?)').run(k,JSON.stringify(x));
 const guard=()=>{if(busy)throw Error('TRANSACTION_IN_PROGRESS')};
 const scope=(a,b)=>a.organizationId===b.organizationId&&a.siteId===b.siteId;
 const same=(a,b)=>['id','organizationId','siteId','stayId','roomId','action','expectedVersion','roomVersion'].every(k=>a[k]===b[k]);
 return {
  seedSynthetic(kind,row){guard();if(!['stay','room'].includes(kind)||!row||!Number.isSafeInteger(row.version)||row.version<0)throw Error('FIXTURE');db.prepare('INSERT INTO reception_rows(k,version,body) VALUES(?,?,?)').run(key(row,kind,row.id),row.version,JSON.stringify(row))},
  seedSyntheticContext(command,context){guard();insert('reception_context',key(command,'context',command.id),context)},
  readSynthetic(kind,c,id){guard();return get('reception_rows',key(c,kind,id))},
  readAudit(c){guard();return get('reception_audit',key(c,'command',c.id))},
  close(){guard();db.close()},
  async transaction(run){guard();busy=true;let started=false,active=false,bound=null,actor=null;
   const check=c=>{if(!active||!bound||!same(c,bound))throw Error('TRANSACTION_SCOPE')};
   try{db.exec('BEGIN IMMEDIATE');started=true;active=true;
    const tx={
     async lockAuthorizedReceptionContext(c){if(!active||bound)throw Error('TRANSACTION_SCOPE');const a=await authorize(c);if(!a||a.authorized!==true||!a.actor||!scope(a.actor,c))return null;bound={...c};actor=a.actor;const context=get('reception_context',key(c,'context',c.id));if(!context)return null;return {...context,authorized:true,actor,stay:get('reception_rows',key(c,'stay',c.stayId)),room:get('reception_rows',key(c,'room',c.roomId))}},
     async findCommittedReception(c){check(c);return get('reception_commits',key(c,'command',c.id))},
     async commitReceptionPair({command:c,actor:a,decision,stay,room}){check(c);if(a.id!==actor.id||a.deviceId!==actor.deviceId||!scope(stay,c)||!scope(room,c)||stay.id!==c.stayId||room.id!==c.roomId||stay.version!==c.expectedVersion+1||room.version!==c.roomVersion+1||stay.status!==decision.stayTo||room.status!==decision.roomTo)throw Error('PAIR_SCOPE');const update=(kind,row,v)=>db.prepare('UPDATE reception_rows SET version=?,body=? WHERE k=? AND version=?').run(row.version,JSON.stringify(row),key(c,kind,row.id),v).changes;
      if(update('stay',stay,c.expectedVersion)!==1)throw Error('STALE_STAY');if(failAfterStayWrite)throw Error('SYNTHETIC_ROLLBACK');if(update('room',room,c.roomVersion)!==1)throw Error('STALE_ROOM');
      const k=key(c,'command',c.id);insert('reception_commits',k,{command:c,actorId:a.id,deviceId:a.deviceId});insert('reception_audit',k,{command:c,actorId:a.id,decision,stayVersion:stay.version,roomVersion:room.version});return {stayVersion:stay.version,roomVersion:room.version}
     }
    };const result=await run(tx);active=false;db.exec('COMMIT');started=false;return result;
   }catch(e){active=false;if(started)db.exec('ROLLBACK');throw e}finally{busy=false}
  }
 };
}
