import {pdfBytes} from './report-pdf-engine.mjs';
import {xlsxBytes} from './report-xlsx-engine.mjs';
const labels={arrivals:'Arrivees',departures:'Departs',sellableRooms:'Chambres disponibles',occupiedRooms:'Chambres occupees',priorityCleaning:'Nettoyages prioritaires',openFaults:'Incidents ouverts',unpaidXaf:'Impayes (FCFA)'};
export function hotelReportBytes(report,format){
 if(!report||report.status!=='prepared'||!/^\d{4}-\d{2}-\d{2}$/.test(report.date)||typeof report.siteName!=='string'||report.siteName.trim()!==report.siteName||report.siteName.length<1||report.siteName.length>120||/[\u0000-\u001f\u007f]/.test(report.siteName)||!Object.keys(labels).every(k=>Number.isSafeInteger(report.metrics?.[k])&&report.metrics[k]>=0)||!['pdf','xlsx'].includes(format))return {status:'rejected',reason:'REPORT_OR_FORMAT'};
 const rows=[['Etablissement',report.siteName],['Date',report.date],['Indicateur','Valeur'],...Object.entries(labels).map(([k,label])=>[label,report.metrics[k]]),['Occupation (%)',report.occupancyPercent===null?'Non disponible':String(Math.round(report.occupancyPercent*100)/100)]];
 return {status:'available',filename:'rapport-'+report.date+'.'+format,contentType:format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',bytes:Buffer.from(format==='pdf'?pdfBytes('NAXA HOTEL - RAPPORT DE NUIT (LABORATOIRE)',rows.map(r=>r.join(' : '))):xlsxBytes(rows)),containsGuestDetails:false};
}
