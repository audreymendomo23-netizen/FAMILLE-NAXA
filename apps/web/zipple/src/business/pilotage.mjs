// Adapted from NAXA Services PerformanceEngine.kt: avg28 and remaining-days projection.
// Only complete observed days with confirmed receipts are used. No zero imputation.
export function estimateDailyReceipts(snapshot){
 const history=snapshot?.history_28;
 if(!Array.isArray(history)||history.length!==28||typeof snapshot.today!=="string")return null;
 const today=Date.parse(snapshot.today+"T00:00:00Z");if(!Number.isFinite(today))return null;
 const days=new Map();
 for(const row of history){
  if(typeof row.day!=="string"||!Number.isSafeInteger(row.recorded_xaf)||row.recorded_xaf<0||days.has(row.day))return null;
  days.set(row.day,row.recorded_xaf);
 }
 let total=0;
 for(let i=1;i<=28;i++){const day=new Date(today-i*86400000).toISOString().slice(0,10);if(!days.has(day))return null;total+=days.get(day);if(!Number.isSafeInteger(total))return null}
 return {daily_xaf:Math.round(total/28),days:28,method:"mean_28_recorded_days"};
}
export function recoverySignals(s){
 const out=[];
 if(s.current_low_stock>0)out.push({code:"STOCK",value:s.current_low_stock});
 if(s.current_late_orders>0)out.push({code:"LATE",value:s.current_late_orders});
 if(s.uncosted_receipts>0)out.push({code:"COST",value:s.uncosted_receipts});
 if(s.absolute_cash_variance_xaf>0)out.push({code:"CASH",value:s.absolute_cash_variance_xaf});
 return out;
}

// BOOTIK server-confirmed reporting + GRILLAD comparable reports, adapted to ZIPPLE.
const validDay=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const nonNegative=v=>Number.isSafeInteger(v)&&v>=0;
export function previousPeriod(start,end){
 if(!validDay(start)||!validDay(end)||start>end)return null;
 const a=Date.parse(start+"T00:00:00Z"),b=Date.parse(end+"T00:00:00Z"),length=(b-a)/86400000+1;
 if(length>366)return null;
 const from=new Date(a-length*86400000).toISOString().slice(0,10),to=new Date(a-86400000).toISOString().slice(0,10);
 return validDay(from)&&validDay(to)?{start:from,end:to}:null;
}
export function comparePeriod(current,prior){
 const bounds=previousPeriod(current?.start,current?.end);
 if(!bounds||prior?.start!==bounds.start||prior?.end!==bounds.end)return null;
 const keys=["recorded_xaf","collected_xaf","expenses_xaf","refunds_xaf","credit_notes_xaf"];
 return keys.map(key=>{const a=current[key],b=prior[key];if(!nonNegative(a)||!nonNegative(b))return {key,current:null,prior:null,delta:null,percent:null};
 const delta=a-b;return {key,current:a,prior:b,delta,percent:b>0?Math.round(delta/b*10000)/100:null}});
}
export function confirmedNetSales(s){
 const a=s?.recorded_xaf,b=s?.refunds_xaf,c=s?.credit_notes_xaf;
 if(![a,b,c].every(nonNegative))return null;const n=a-b-c;return Number.isSafeInteger(n)?n:null;
}
export function pilotageReportRows(s,en){
 if(!s||!validDay(s.start)||!validDay(s.end)||s.start>s.end||typeof s.as_of!=="string"||!Number.isFinite(Date.parse(s.as_of)))return null;
 const t=(a,b)=>en?b:a;
 const value=(v,signed=false)=>Number.isSafeInteger(v)&&(signed||v>=0)?String(v):t("Indisponible","Unavailable");
 const rows=[["ZIPPLE",t("Rapport indicatif de pilotage","Indicative performance report")],[t("Période","Period"),s.start+" — "+s.end+" · Africa/Douala"],[t("Arrêté serveur","Server snapshot"),s.as_of],[t("Périmètre","Scope"),t("Établissement autorisé courant","Current authorized site")]];
 for(const [key,label] of [["recorded_xaf",t("Ventes enregistrées","Recorded sales")],["refunds_xaf",t("Remboursements","Refunds")],["credit_notes_xaf",t("Avoirs","Credit notes")],["collected_xaf",t("Encaissements bruts","Gross collections")],["known_cost_xaf",t("Coût connu","Known cost")],["gross_margin_xaf",t("Marge brute connue","Known gross margin")],["expenses_xaf",t("Charges","Expenses")]])rows.push([label,value(s[key],key==="gross_margin_xaf")+" FCFA"]);
 rows.push([t("Ventes nettes","Net sales"),value(confirmedNetSales(s),true)+" FCFA"],[t("Reçus sans coût","Receipts without cost"),value(s.uncosted_receipts)],[t("Stock au seuil — état courant","Low stock — current state"),value(s.current_low_stock)],[t("Retards — état courant","Overdue orders — current state"),value(s.current_late_orders)],[t("Document de gestion, ni clôture de caisse ni état réglementaire.","Management report, neither cash closing nor statutory statement.")]);
 return rows;
}

// NAXA SERVICES performance comparison: no conclusions from insufficient observations.
export function feedbackComparison(current,prior){
 const bounds=previousPeriod(current?.start,current?.end);
 if(!bounds||prior?.start!==bounds.start||prior?.end!==bounds.end)return null;
 const read=s=>{const count=s.feedback_count,average=s.feedback_average;
  if(!nonNegative(count))return null;
  if(count===0)return average==null?{count,average:null}:null;
  return typeof average==="number"&&Number.isFinite(average)&&average>=1&&average<=5?{count,average}:null;
 };
 const a=read(current),b=read(prior);if(!a||!b)return null;
 const sufficient=a.count>=10&&b.count>=10&&a.average!==null&&b.average!==null;
 return {current:a,prior:b,sufficient,delta:sufficient?Math.round((a.average-b.average)*100)/100:null};
}
