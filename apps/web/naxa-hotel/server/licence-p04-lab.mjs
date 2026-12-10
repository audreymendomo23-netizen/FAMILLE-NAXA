import {DatabaseSync} from 'node:sqlite';
import {prepareHotelCycle} from '../src/licence-cycle.mjs';
const reject=reason=>({status:'rejected',reason});
const included=['pms','reception','folio','housekeeping','maintenance','team','stock','finance','reporting','guest_qr','zipple_integration','loyable_integration','naxa_security_base'];
// Synthetic billing evidence only, no invoice issuance, real payment or production grant.
export function openHotelLicenceLab({filename,resolvePayment,clock=Date.now}={}){
 if(typeof resolvePayment!=='function')throw Error('PAYMENT_RESOLVER');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS cycles(org TEXT NOT NULL,contract TEXT NOT NULL,id TEXT NOT NULL,start INTEGER NOT NULL,end INTEGER NOT NULL,payment TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,contract,id),UNIQUE(org,payment))');
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 return {
 freeze(input){const {contract,cycle,actor}=input??{};if(actor?.verified!==true||actor.role!=='billing_admin'||actor.organizationId!==contract?.organizationId||cycle?.period!=='monthly')return reject('SCOPE_OR_PERIOD');
  return tx(()=>{const k=[contract.organizationId,contract.id],row=db.prepare('SELECT body FROM cycles WHERE org=? AND contract=? AND id=?').get(...k,cycle.id);if(row){const p=JSON.parse(row.body);return p.start===cycle.start&&p.end===cycle.end?{status:'committed',replayed:true,amountXaf:p.amountXaf,rooms:p.rooms}:reject('CYCLE_COLLISION')}
   const candidate=prepareHotelCycle(input);if(candidate.status!=='ready_to_freeze_server_snapshot')return candidate;
   if(db.prepare('SELECT id FROM cycles WHERE org=? AND contract=? AND start<? AND end>?').get(...k,cycle.end,cycle.start))return reject('OVERLAP');
   const payment=resolvePayment(contract,cycle);if(!payment||payment.verified!==true||payment.status!=='confirmed'||payment.organizationId!==contract.organizationId||payment.contractId!==contract.id||payment.cycleId!==cycle.id||payment.currency!=='XAF'||payment.amountXaf!==candidate.amountXaf||typeof payment.reference!=='string'||!payment.reference||db.prepare('SELECT id FROM cycles WHERE org=? AND payment=?').get(contract.organizationId,payment.reference))return reject('PAYMENT_PROOF');
   db.prepare('INSERT INTO cycles VALUES(?,?,?,?,?,?,?)').run(...k,cycle.id,cycle.start,cycle.end,payment.reference,JSON.stringify({...candidate,status:'frozen',siteIds:contract.siteIds,modules:included}));return {status:'committed',amountXaf:candidate.amountXaf,rooms:candidate.rooms,replayed:false};
  });
 },
 access({organizationId,contractId,siteId,actor}={}){if(actor?.verified!==true||actor.organizationId!==organizationId||!actor.siteIds?.includes(siteId))return reject('SCOPE');const now=clock(),row=db.prepare('SELECT body FROM cycles WHERE org=? AND contract=? AND start<=? AND end>?').get(organizationId,contractId,now,now);if(!row)return {status:'expired',serverAccess:false,modules:[],paymentScreen:true};const p=JSON.parse(row.body);if(!p.siteIds.includes(siteId))return reject('SCOPE');return {status:'active',serverAccess:true,modules:p.modules,period:'monthly'}},
 close(){db.close()}
 }
}
