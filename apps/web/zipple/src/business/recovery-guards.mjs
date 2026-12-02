// Adaptation of NAXA FAQ, NAXA SERVICES compensation checks and BOOTIK integer stock parsing.
const normalized=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function matchesHelp(text,query){const words=normalized(query).split(/\s+/).filter(Boolean);const hay=normalized(text);return words.every(w=>hay.includes(w))}
export function exactInteger(v){if(typeof v==="string"&&/^\d{1,15}$/.test(v))v=Number(v);return Number.isSafeInteger(v)&&v>=0?v:null}
export function approvedCompensation(rows){if(!Array.isArray(rows))return null;let total=0;const seen=new Set();for(const x of rows){if(!x||typeof x.state!=="string"||typeof x.kind!=="string")return null;if(x.id!==undefined){if(typeof x.id!=="string"||!x.id||seen.has(x.id))return null;seen.add(x.id)}if(x.state!=="approved"||x.kind==="absence")continue;const n=exactInteger(x.amount_xaf);if(!["bonus","commission","advance"].includes(x.kind)||n===null||n<1||n>2147483647||!Number.isSafeInteger(total+n))return null;total+=n}return total}
export function exactMilli(v){if(typeof v!=="string"||!/^\d{1,9}(\.\d{1,3})?$/.test(v))throw Error("INVALID_QUANTITY");const [whole,fraction=""]=v.split(".");const n=Number(whole)*1000+Number(fraction.padEnd(3,"0"));if(!Number.isSafeInteger(n))throw Error("INVALID_QUANTITY");return n}

// Evidence policy: signature check is not an antivirus result. NAXA SECURITY evidence boundaries.
export function validEvidenceBytes(bytes,mime){if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>2097152)return false;const b=bytes;switch(mime){case "application/pdf":return b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70&&b[4]===45;case "image/jpeg":return b[0]===255&&b[1]===216&&b[2]===255;case "image/png":return [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);default:return false}}
// Only known screen IDs can be navigation targets. Authorization is checked separately.
export function knownTarget(target,ids){return typeof target==="string"&&Array.isArray(ids)&&ids.includes(target)}
// Preserve the distinction between observed qualifications and missing/invalid data.
export function referralMetrics(rows){if(!Array.isArray(rows))return null;const ids=new Set();let qualified=0;for(const x of rows){if(!x||typeof x.id!=="string"||!x.id||ids.has(x.id)||typeof x.qualified!=="boolean")return null;ids.add(x.id);if(x.qualified)qualified++}return {total:ids.size,qualified,pending:ids.size-qualified,conversion:ids.size?qualified/ids.size*100:null}}

/** Scoped article/lot resolution: refuse ambiguous or malformed identifiers. */
export function resolveScopedScan(raw,lots,ingredients){
 if(typeof raw!=="string"||!Array.isArray(lots)||!Array.isArray(ingredients))return null;
 const code=raw.trim().toUpperCase();if(!code||code.length>100||/[\u0000-\u001f\u007f]/.test(code))return null;
 const norm=v=>typeof v==="string"?v.trim().toUpperCase():"";
 const sku=new Set(ingredients.filter(i=>i&&norm(i.sku)===code&&typeof i.id==="string"&&i.id).map(i=>i.id));
 if(sku.size>1)return null;
 const matches=lots.filter(l=>l&&typeof l.id==="string"&&l.id&&(norm(l.id)===code||norm(l.lot_label)===code||sku.has(l.ingredient_id)));
 return matches.length===1?matches[0].id:null;
}
/** Adapted from shared WhatsApp safeMessage: use structured purchase fields rather than
 * rejecting legitimate 4–8 digit XAF totals. No claim of WhatsApp delivery or consent. */
export function safePurchaseShare(phone,fields,text){
 if(typeof phone!=="string"||!/^\d{9,15}$/.test(phone)||!Array.isArray(fields)||typeof text!=="string"||!text.trim()||text.length>12000)return null;
 const secret=/\b(?:pin|otp|one[- ]time password|code secret|verification code|mot de passe|password|access token|jeton d.acces|code de verification)\b/i;
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)||secret.test(normalized(text)))return null;
 for(const x of fields){if(typeof x!=="string"||!x.trim()||x.length>300||/[\u0000-\u001f\u007f]/.test(x)||secret.test(normalized(x)))return null}
 return "https://wa.me/"+phone+"?text="+encodeURIComponent(text);
}

// Shared WhatsApp safeMessage policy adapted for free-form customer text.
// Explicit consent is a UI confirmation only; no delivery or stored consent claim.
export function customerMessageLink(phone,text,consent){
 if(consent!==true||typeof phone!=="string"||!/^237[67]\d{8}$/.test(phone)||typeof text!=="string"||!text.trim()||text.length>500)return null;
 const q=normalized(text);
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)||/\b(?:pin|otp|one[- ]time password|code secret|verification code|mot de passe|password|access token|jeton d.acces|code de verification)\b/i.test(q)||/(?<!\d)\d{4,8}(?!\d)/.test(q))return null;
 return "https://wa.me/"+phone+"?text="+encodeURIComponent(text.trim());
}
export function receivableTotals(rows,today){
 if(!Array.isArray(rows)||typeof today!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(today))return null;
 const validDay=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
 if(!validDay(today))return null;
 const seen=new Set();let open=0n,late=0n,due=0n,openCount=0,lateCount=0,dueCount=0;
 for(const r of rows){const n=exactInteger(r?.balance_xaf);if(!r||typeof r.id!=="string"||!r.id||seen.has(r.id)||n===null||!validDay(r.due_on))return null;seen.add(r.id);if(n===0)continue;open+=BigInt(n);openCount++;if(r.due_on<today){late+=BigInt(n);lateCount++}else if(r.due_on===today){due+=BigInt(n);dueCount++}}
 return {open:open.toString(),late:late.toString(),due:due.toString(),openCount,lateCount,dueCount};
}
// Consolidated finance figures are exact signed integer strings; no conversion to JS float.
export function exactLedgerAmount(v){
 if(typeof v==="number"&&Number.isSafeInteger(v))return BigInt(v);
 if(typeof v==="string"&&/^-?\d{1,30}$/.test(v))return BigInt(v);
 return null;
}
export function groupResultRows(group){
 if(!Array.isArray(group?.sites)||!Number.isSafeInteger(group.sites_included)||group.sites_included!==group.sites.length)return null;
 const seen=new Set(),rows=[];
 let revenue=0n,expenses=0n,result=0n;
 for(const x of group.sites){if(!x||typeof x.site_id!=="string"||!x.site_id||seen.has(x.site_id)||typeof x.site_name!=="string"||!x.site_name.trim())return null;seen.add(x.site_id);const r=exactLedgerAmount(x.revenue_xaf),e=exactLedgerAmount(x.expenses_xaf),n=exactLedgerAmount(x.result_xaf);if(r===null||e===null||n===null||r-e!==n)return null;revenue+=r;expenses+=e;result+=n;rows.push({id:x.site_id,name:x.site_name,revenue:r.toString(),expenses:e.toString(),result:n.toString()})}
 if(exactLedgerAmount(group.revenue_xaf)!==revenue||exactLedgerAmount(group.expenses_xaf)!==expenses||exactLedgerAmount(group.result_xaf)!==result)return null;
 return rows;
}
