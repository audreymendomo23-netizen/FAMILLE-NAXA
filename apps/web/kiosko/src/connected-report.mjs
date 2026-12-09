import {readWorkspaceContext} from './rpc-transport.mjs';
import {createBusinessBridge} from './business-bridge.mjs';
import {pdfBytes,downloadPdf} from './recovered/pdf-export.mjs';
import {xlsxBytes,downloadXlsx} from './recovered/xlsx-export.mjs';
export async function connectedJournalRows(scope,invoke,now=new Date()){
 const context=await readWorkspaceContext(invoke);
 const site=context.sites.find(s=>s.org_id===scope.orgId&&s.site_id===scope.siteId&&s.read);
 if(context.app_id!==scope.appId||context.actor!==scope.userId||!site||!site.name.trim()||site.name.length>200||/[\r\n\u0000-\u001f]/.test(site.name))throw Error('EXPORT_SCOPE_DENIED');
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const r=await createBusinessBridge(scope,invoke).records('journal',100);
 const exact=n=>{if(!Number.isSafeInteger(n)||n<0)throw Error('INVALID_AMOUNT');return String(n)};
 return [['KIOSKO - JOURNAL DECLARATIF NON CONFIRME'],['Etablissement',site.name],['Couverture',r.truncated?'100 premiers enregistrements - rapport partiel':'Enregistrements retournes par le serveur'],['Date de generation (Africa/Douala)',date],['Reference etablissement',scope.siteId],['Nature','Reseau','Montant FCFA','Version','Etat'],...r.rows.map(x=>{if(!['open','close','deposit','withdrawal','supply'].includes(x.kind)||!['OM','MTN',null].includes(x.network)||x.status!=='recorded_unverified')throw Error('INVALID_JOURNAL');return [x.kind,x.network??'',exact(x.amount),exact(x.result_version),'recorded_unverified']})];
}
export async function exportConnectedJournal(scope,invoke,format){
 const rows=await connectedJournalRows(scope,invoke),name='kiosko-journal-'+scope.siteId;
 if(format==='pdf')return downloadPdf(name+'.pdf','KIOSKO - JOURNAL DECLARATIF',rows.map(x=>x.join(' : ')));
 if(format==='xlsx')return downloadXlsx(name+'.xlsx',rows);
 throw Error('INVALID_FORMAT');
}
export function journalBytes(rows,format){if(format==='pdf')return pdfBytes('KIOSKO - JOURNAL DECLARATIF',rows.map(x=>x.join(' : ')));if(format==='xlsx')return xlsxBytes(rows);throw Error('INVALID_FORMAT')}
