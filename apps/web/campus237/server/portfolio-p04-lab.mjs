import {DatabaseSync} from 'node:sqlite';
import {createHash,verify} from 'node:crypto';
import {portfolioAppend} from '../src/portfolio-append.mjs';
import {schoolTransfer} from '../src/school-transfer.mjs';
const deny=reason=>({status:'rejected',reason});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
const hash=b=>createHash('sha256').update(b).digest('hex');
export function portfolioSigningBytes(e){return Buffer.from(JSON.stringify([e.id,e.portfolioId,e.studentId,e.issuerSchoolId,e.documentRef,e.periodId,e.integrityHash,e.signatureRef,e.issuedAt,e.kind,e.documentType,e.targetEventId??null,e.reasonRef??null]))}
export function openPortfolioP04Lab({filename,resolveIssuer,resolveTransferProof,clock=Date.now}={}){
 if(typeof resolveIssuer!=='function'||typeof resolveTransferProof!=='function')throw Error('RESOLVERS_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS portfolios(id TEXT PRIMARY KEY,student TEXT NOT NULL); CREATE TABLE IF NOT EXISTS entries(portfolio TEXT NOT NULL,id TEXT NOT NULL,school TEXT NOT NULL,body TEXT NOT NULL,document BLOB NOT NULL,signature BLOB NOT NULL,PRIMARY KEY(portfolio,id)); CREATE TABLE IF NOT EXISTS transfers(id TEXT PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS transfer_audit(transfer TEXT NOT NULL,event TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(transfer,event))');
 const atomic=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec(r.status==='committed'?'COMMIT':'ROLLBACK');return r}catch(e){db.exec('ROLLBACK');throw e}};
 const read=(sql,...args)=>{const r=db.prepare(sql).get(...args);return r?JSON.parse(r.body):null};
 const list=p=>db.prepare('SELECT body FROM entries WHERE portfolio=? ORDER BY rowid').all(p).map(r=>JSON.parse(r.body));
 const key=(event)=>{const k=resolveIssuer(event.issuerSchoolId,event.signatureRef,event.studentId,event.issuedAt);return k&&k.authorized===true&&k.schoolId===event.issuerSchoolId&&k.signatureRef===event.signatureRef?k:null};
 const check=(e,bytes,sig)=>{const k=key(e);try{return !!k&&hash(bytes)===e.integrityHash&&verify(null,portfolioSigningBytes(e),k.publicKey,sig)}catch{return false}};
 return {
  seedPortfolio(p){if(!id(p?.id)||!id(p.studentId))throw Error('FIXTURE');db.prepare('INSERT INTO portfolios VALUES(?,?)').run(p.id,p.studentId)},
  seedTransfer(t){if(!id(t?.id)||t.version!==0||t.state!=='draft'||!id(t.portfolioId)||!db.prepare('SELECT id FROM portfolios WHERE id=? AND student=?').get(t.portfolioId,t.studentId))throw Error('FIXTURE');db.prepare('INSERT INTO transfers VALUES(?,?,?)').run(t.id,0,JSON.stringify(t))},
  append({portfolioId,actor,event,document,signature}={}){
   if(actor?.verified!==true||!id(portfolioId)||!event||!['report_card','certificate','official_record'].includes(event.documentType)||!Buffer.isBuffer(document)||document.length<1||document.length>1048576||!Buffer.isBuffer(signature)||signature.length!==64||!Number.isSafeInteger(event.issuedAt)||event.issuedAt>clock())return deny('SCOPE_OR_FORMAT');
   return atomic(()=>{const row=db.prepare('SELECT student FROM portfolios WHERE id=?').get(portfolioId);if(!row||!check(event,document,signature))return deny('SIGNATURE_OR_INTEGRITY');
    const d=portfolioAppend({portfolio:{id:portfolioId,studentId:row.student},actor,event:{...event,signatureVerified:true,issuerAuthorized:true},previousEvents:list(portfolioId)});if(d.status!=='ready_for_append_only_transaction')return d;
    db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?)').run(portfolioId,event.id,actor.schoolId,JSON.stringify({...d,id:event.id,documentType:event.documentType}),document,signature);return {status:'committed',eventId:event.id};
   });
  },
  verifyEntry({portfolioId,eventId}={}){const r=db.prepare('SELECT body,document,signature FROM entries WHERE portfolio=? AND id=?').get(portfolioId,eventId);if(!r)return {status:'unavailable'};const e=JSON.parse(r.body);return {status:check(e,r.document,r.signature)?'verified':'invalid'}},
  manifest({portfolioId,schoolId}={}){const rows=list(portfolioId).filter(e=>e.issuerSchoolId===schoolId);return {reference:hash(Buffer.from(JSON.stringify(rows.map(e=>[e.id,e.integrityHash,e.signatureRef])))),count:rows.length}},
  transition({transferId,actor,event}={}){
   if(actor?.verified!==true||!id(transferId)||!id(event?.id))return deny('SCOPE');
   return atomic(()=>{if(db.prepare('SELECT event FROM transfer_audit WHERE transfer=? AND event=?').get(transferId,event.id))return deny('REPLAY');const t=read('SELECT body FROM transfers WHERE id=?',transferId);if(!t||t.version>=Number.MAX_SAFE_INTEGER||event.at<=(t.updatedAt??-1))return deny('TRANSFER');
    const proof=resolveTransferProof(t,actor,event);if(!proof)return deny('PROOF');
    const manifest=this.manifest({portfolioId:t.portfolioId,schoolId:t.originSchoolId});
    if(['prepare','consent','transmit','accept','confirm'].includes(event.action)&&(manifest.count===0||proof.manifestRef!==manifest.reference))return deny('MANIFEST_CHANGED');
    if(['transmit','accept','confirm'].includes(event.action)&&list(t.portfolioId).filter(e=>e.issuerSchoolId===t.originSchoolId).some(e=>this.verifyEntry({portfolioId:t.portfolioId,eventId:e.id}).status!=='verified'))return deny('INTEGRITY');
    const d=schoolTransfer({transfer:t,actor,event,proof});if(d.status!=='ready_for_server_transaction')return d;
    const next={...t,state:d.to,version:t.version+1,manifestRef:d.manifestRef,updatedAt:d.at};db.prepare('UPDATE transfers SET version=?,body=? WHERE id=? AND version=?').run(next.version,JSON.stringify(next),transferId,t.version);db.prepare('INSERT INTO transfer_audit VALUES(?,?,?)').run(transferId,event.id,JSON.stringify(d));return {status:'committed',state:next.state,version:next.version};
   });
  },
  destinationView({transferId,actor}={}){const t=read('SELECT body FROM transfers WHERE id=?',transferId);if(!t||actor?.verified!==true||actor.role!=='director'||actor.schoolId!==t.destinationSchoolId||!['transmitted','accepted','confirmed'].includes(t.state))return deny('SCOPE');if(this.manifest({portfolioId:t.portfolioId,schoolId:t.originSchoolId}).reference!==t.manifestRef)return deny('MANIFEST_CHANGED');const rows=list(t.portfolioId).filter(e=>e.issuerSchoolId===t.originSchoolId);if(rows.some(e=>this.verifyEntry({portfolioId:t.portfolioId,eventId:e.id}).status!=='verified'))return deny('INTEGRITY');return {status:'available',records:rows.map(e=>({eventId:e.id,documentRef:e.documentRef,documentType:e.documentType,integrityHash:e.integrityHash,issuerSchoolId:e.issuerSchoolId}))}},
  close(){db.close()}
 }
}
