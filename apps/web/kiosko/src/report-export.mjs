import {pdfBytes,downloadPdf} from './recovered/pdf-export.mjs';
import {xlsxBytes,downloadXlsx} from './recovered/xlsx-export.mjs';
import {report} from './manual-domain.mjs';
export function demoReportRows(state,site){const s=state.sites.find(x=>x.id===site);if(!s)throw Error('UNKNOWN_SITE');const r=report(state,site);return [['KIOSKO - DEMONSTRATION',site],['Indicateur','FCFA'],['Espèces',s.cash],['Float OM',s.float.OM],['Float MTN',s.float.MTN],['Caisse commerciale',s.pos],['CA commercial',r.revenue],['Commission',r.commission],['Charges',r.expense],['Marge indicative',r.margin],['Journal déclaratif (non confirmé)','Montant'],...r.journal.map(x=>[x.kind,x.amount??''])]}
export function demoPdf(state,site){return pdfBytes('KIOSKO - RAPPORT FICTIF',demoReportRows(state,site).map(r=>r.join(' : ')))}
export function demoXlsx(state,site){return xlsxBytes(demoReportRows(state,site))}
export function exportDemo(state,site,format){const rows=demoReportRows(state,site);if(format==='pdf')return downloadPdf('kiosko-demo-'+site+'.pdf','KIOSKO - RAPPORT FICTIF',rows.map(r=>r.join(' : ')));if(format==='xlsx')return downloadXlsx('kiosko-demo-'+site+'.xlsx',rows);throw Error('INVALID_FORMAT')}
