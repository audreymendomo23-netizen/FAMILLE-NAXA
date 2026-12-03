// Local, deterministic query interpretation. No generative provider and no external personal data.
const normalize=q=>String(q).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function questionTopic(question){
 if(typeof question!=="string")return null;
 const q=normalize(question);
 if(!q||q.length>300)return null;
 if(/\b(modifier|supprimer|payer|effacer|annuler|delete|change|pay|cancel|ignore|password|secret|token|mot de passe)\b/.test(q))return null;
 const match=[["group",/\b(multisite|multi.site|groupe|group|consolidation|consolide)\b/],["cash",/\b(caisse|cash|encaissements?|collections?)\b/],["feedback",/\b(avis|satisfaction|feedback|reviews?)\b/],["stock",/\b(stock|stocks|ruptures?|inventory)\b/],["credit",/\b(creances?|ardoises?|debt|receivables?)\b/],["margin",/\b(marge|marges|margin|profit|couts?|costs?)\b/],["sales",/\b(ventes?|sales|revenu|revenue|chiffre d.affaires|ca)\b/]].filter(([,r])=>r.test(q));
 return match.length===1?match[0][0]:null;
}
export function answerRows(topic,source){
 const fields={sales:["recorded_xaf","refunds_xaf","credit_notes_xaf","receipts"],cash:["collected_xaf","absolute_cash_variance_xaf"],margin:["known_cost_xaf","gross_margin_xaf","uncosted_receipts","expenses_xaf"],stock:["current_low_stock"],credit:["due","late","count"],feedback:["feedback_count","feedback_average"],group:["sites_included","sites_total","revenue_xaf","expenses_xaf","result_xaf","unclassified","pending_sources","unknown_cost_receipts"]}[topic];
 if(!fields)return [];
 return fields.map(key=>{const v=source?.[key];const n=typeof v==="number"?v:typeof v==="string"&&/^-?\d{1,16}(?:\.\d{1,4})?$/.test(v)?Number(v):NaN;const signed=["gross_margin_xaf","result_xaf"].includes(key);const valid=key==="feedback_average"?Number.isFinite(n)&&n>=0&&n<=5:Number.isSafeInteger(n)&&(signed||n>=0);return {key,value:valid?String(n):null}});
}
export function feedbackReasons(metrics){
 if(!Array.isArray(metrics?.feedback_reasons))return null;
 const allowed=new Set(["wait","accuracy","quality","temperature","presentation","welcome","other"]);
 const seen=new Set(),rows=[];
 for(const r of metrics.feedback_reasons){if(!r||!allowed.has(r.reason))continue;if(!Number.isSafeInteger(r.count)||r.count<1||seen.has(r.reason))return null;seen.add(r.reason);rows.push({reason:r.reason,count:r.count})}
 return rows.sort((a,b)=>b.count-a.count||a.reason.localeCompare(b.reason));
}
export async function localSpeechAvailable(C,lang){if(typeof C!=="function"||typeof C.available!=="function"||!["fr-FR","en-US"].includes(lang))return false;try{return await C.available({langs:[lang],processLocally:true})==="available"}catch{return false}}
export function extractDocument(text){
 const lines=String(text).slice(0,12000).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const totals=[];
 for(const line of lines){
  const m=line.match(/^(?:TOTAL\s*(?:TTC|A PAYER|À PAYER)?|NET\s*(?:A|À)\s*PAYER|AMOUNT\s*DUE|GRAND\s*TOTAL)\s*[:=]?\s*([\d][\d .\u00a0\u202f]*)(?:\s*(?:FCFA|XAF|F CFA))?\s*$/i);
  if(m){const raw=m[1].trim().replace(/[\u00a0\u202f]/g," ");if(!/^(?:\d+|\d{1,3}(?: \d{3})+|\d{1,3}(?:\.\d{3})+)$/.test(raw))continue;const n=Number(raw.replace(/[ .]/g,""));if(Number.isSafeInteger(n)&&n>0&&n<=2147483647)totals.push(n)}
 }
 const refs=lines.flatMap(l=>{const m=l.match(/^(?:FACTURE|INVOICE|BON|REFERENCE|RÉFÉRENCE|REF)\s*(?:N[°ºo.]?\s*)?[:#]?\s*([A-Z0-9][A-Z0-9/_-]{3,79})$/i);return m?[m[1]]:[]});
 const dates=lines.flatMap(l=>{const m=l.match(/^DATE\s*[:]?\s*(\d{4}-\d{2}-\d{2})$/i);if(!m)return [];const n=Date.parse(m[1]+"T00:00:00Z");return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===m[1]?[m[1]]:[]});
 const unique=a=>[...new Set(a)];return {amount:unique(totals).length===1?String(totals[0]):"",reference:unique(refs).length===1?refs[0]:"",date:unique(dates).length===1?dates[0]:"",ambiguous:unique(totals).length>1||unique(refs).length>1||unique(dates).length>1};
}

/** Read-only reconciliation against the current authorized procurement snapshot.
 * Match the PURCHASE reference, not necessarily the supplier's invoice number.
 * No receipt, expense, payment or ledger mutation is produced by this comparison.
 */
export function reconcilePurchase(snapshot,reference,invoiceAmount){
 const ref=typeof reference==="string"?reference.trim().toUpperCase():"";
 const amount=v=>{if(typeof v==="string"&&/^\d{1,15}$/.test(v))v=Number(v);return Number.isSafeInteger(v)&&v>=0?v:null};
 const invoice=amount(invoiceAmount);
 if(!ref||ref.length>160||invoice===null||invoice===0||!Array.isArray(snapshot?.purchases)||!Array.isArray(snapshot?.batches))return null;
 const purchases=snapshot.purchases,batches=snapshot.batches;
 const ids=new Map();for(const p of purchases){if(!p||typeof p.id!=="string"||!p.id||ids.has(p.id))return null;ids.set(p.id,p)}
 const matches=batches.filter(b=>typeof b?.reference==="string"&&b.reference.trim().toUpperCase()===ref);
 const singles=purchases.filter(p=>typeof p.reference==="string"&&p.reference.trim().toUpperCase()===ref);
 if(matches.length>1||(!matches.length&&singles.length!==1))return null;
 let rows=singles;
 if(matches.length){const b=matches[0];if(!Array.isArray(b.purchase_ids)||!b.purchase_ids.length||new Set(b.purchase_ids).size!==b.purchase_ids.length||singles.some(p=>!b.purchase_ids.includes(p.id)))return null;rows=b.purchase_ids.map(id=>ids.get(id));if(rows.some(p=>!p||p.supplier_id!==b.supplier_id))return null}
 else if(batches.some(b=>Array.isArray(b?.purchase_ids)&&b.purchase_ids.includes(rows[0].id)))return null;
 let ordered=0,received=0,paid=0,complete=true;
 for(const p of rows){const q=amount(p.qty_milli),r=amount(p.received_milli),o=amount(p.total_xaf),c=amount(p.received_cost),v=amount(p.paid_xaf);if([q,r,o,c,v].some(n=>n===null)||q===0||r>q||c>o||v>c||!Number.isSafeInteger(ordered+o)||!Number.isSafeInteger(received+c)||!Number.isSafeInteger(paid+v))return null;ordered+=o;received+=c;paid+=v;complete=complete&&q===r}
 return {ordered,received,paid,invoice,delta:invoice-received,complete,matched:complete&&invoice===received};
}
