import {DatabaseSync} from 'node:sqlite';
import {prepareNightClosure} from '../src/night-closure.mjs';
import {hotelReportBytes} from './report-p04-formats.mjs';
import {hotelBriefing} from '../src/hotel-briefing.mjs';
export function openNightReportP04Lab({filename,resolveContext}={}){
 if(typeof resolveContext!=='function')throw Error('RESOLVER_REQUIRED');
 const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS briefings(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,slot TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,date,slot)); CREATE TABLE IF NOT EXISTS closures(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,date)); CREATE TABLE IF NOT EXISTS reports(org TEXT NOT NULL,site TEXT NOT NULL,date TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(org,site,date))');
 const deny=reason=>({status:'rejected',reason});
 const readReport=({organizationId,siteId,businessDate,actor}={})=>{if(actor?.verified!==true||actor.organizationId!==organizationId||!Array.isArray(actor.siteIds)||!actor.siteIds.includes(siteId)||!['manager','group_director','owner'].includes(actor.role))return deny('SCOPE');const r=db.prepare('SELECT body FROM reports WHERE org=? AND site=? AND date=?').get(organizationId,siteId,businessDate);return r?{status:'available',report:JSON.parse(r.body)}:{status:'unavailable'}};
 return {
 closeNight({organizationId,siteId,businessDate,actor,expectedVersion}={}){
  if(actor?.verified!==true||actor.organizationId!==organizationId||actor.siteId!==siteId)return deny('SCOPE');
  db.exec('BEGIN IMMEDIATE');try{const k=[organizationId,siteId,businessDate];if(db.prepare('SELECT date FROM closures WHERE org=? AND site=? AND date=?').get(...k)){db.exec('ROLLBACK');return deny('ALREADY_CLOSED')}
   const x=resolveContext({organizationId,siteId,businessDate});if(!x||x.session?.organizationId!==organizationId||x.session.siteId!==siteId||x.session.businessDate!==businessDate){db.exec('ROLLBACK');return deny('CONTEXT')}
   const r=prepareNightClosure({...x,actor,expectedVersion});if(r.status!=='ready_for_atomic_daily_closure'){db.exec('ROLLBACK');return r}
   const report=hotelBriefing({snapshot:x.snapshot,actor:{...actor,siteIds:[siteId]},now:x.at,maxAgeMs:x.maxAgeMs});if(report.status!=='prepared'||report.siteId!==siteId||report.date!==businessDate){db.exec('ROLLBACK');return deny('REPORT_REVIEW')}
   db.prepare('INSERT INTO closures VALUES(?,?,?,?)').run(...k,JSON.stringify(r));db.prepare('INSERT INTO reports VALUES(?,?,?,?)').run(...k,JSON.stringify({...report,siteName:x.snapshot.siteName??null}));db.exec('COMMIT');return {status:'committed',reportPrepared:true,deliveryConfirmed:false};
  }catch(e){db.exec('ROLLBACK');throw e}
 },
 prepareBriefing({organizationId,siteId,businessDate,slot,actor}={}){if(actor?.verified!==true||actor.organizationId!==organizationId||actor.siteId!==siteId||actor.role!=='manager'||!['morning','evening'].includes(slot))return deny('SCOPE');db.exec('BEGIN IMMEDIATE');try{const x=resolveContext({organizationId,siteId,businessDate,slot});const snapshot=x?.snapshot;if(!snapshot||snapshot.organizationId!==organizationId||snapshot.siteId!==siteId||snapshot.date!==businessDate||snapshot.slot!==slot){db.exec('ROLLBACK');return deny('SNAPSHOT_SCOPE')}const r=hotelBriefing({snapshot,actor:{...actor,siteIds:[siteId]},now:x.at,maxAgeMs:x.maxAgeMs});if(r.status!=='prepared'){db.exec('ROLLBACK');return r}const k=[organizationId,siteId,businessDate,slot],prior=db.prepare('SELECT body FROM briefings WHERE org=? AND site=? AND date=? AND slot=?').get(...k);if(prior){db.exec('ROLLBACK');return deny('ALREADY_PREPARED')}db.prepare('INSERT INTO briefings VALUES(?,?,?,?,?)').run(...k,JSON.stringify({...r,slot,siteName:snapshot.siteName??null}));db.exec('COMMIT');return {status:'committed',slot,deliveryConfirmed:false}}catch(e){db.exec('ROLLBACK');throw e}},
 briefing({organizationId,siteId,businessDate,slot,actor}={}){if(actor?.verified!==true||actor.organizationId!==organizationId||!actor.siteIds?.includes(siteId)||!['manager','group_director','owner'].includes(actor.role))return deny('SCOPE');const row=db.prepare('SELECT body FROM briefings WHERE org=? AND site=? AND date=? AND slot=?').get(organizationId,siteId,businessDate,slot);return row?{status:'available',report:JSON.parse(row.body)}:{status:'unavailable'}},
 report:readReport,
 exportReport(input,format){const r=readReport(input);return r.status==='available'?hotelReportBytes(r.report,format):r},
 exportCsv(input){
  const r=readReport(input);if(r.status!=='available')return r;
  const x=r.report,keys=['arrivals','departures','sellableRooms','occupiedRooms','priorityCleaning','openFaults','unpaidXaf'];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!keys.every(k=>Number.isSafeInteger(x.metrics[k])&&x.metrics[k]>=0))return deny('REPORT_INTEGRITY');
  const rows=[['date','metric','value'],...keys.map(k=>[x.date,k,String(x.metrics[k])]),[x.date,'occupancyPercent',x.occupancyPercent===null?'':String(x.occupancyPercent)]];
  return {status:'available',contentType:'text/csv; charset=utf-8',filename:'rapport-'+x.date+'.csv',bytes:Buffer.from(rows.map(r=>r.join(',')).join('\r\n')+'\r\n','utf8'),containsGuestDetails:false};
 },
 close(){db.close()}
 }
}
