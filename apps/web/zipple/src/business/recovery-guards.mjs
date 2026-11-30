// Adaptation of NAXA FAQ, NAXA SERVICES compensation checks and BOOTIK integer stock parsing.
const normalized=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function matchesHelp(text,query){const words=normalized(query).split(/\s+/).filter(Boolean);const hay=normalized(text);return words.every(w=>hay.includes(w))}
export function exactInteger(v){if(typeof v==="string"&&/^\d{1,15}$/.test(v))v=Number(v);return Number.isSafeInteger(v)&&v>=0?v:null}
export function approvedCompensation(rows){if(!Array.isArray(rows))return null;let total=0;for(const x of rows){if(x.state!=="approved"||x.kind==="absence")continue;const n=exactInteger(x.amount_xaf);if(!["bonus","commission","advance"].includes(x.kind)||n===null||n<1||n>2147483647||!Number.isSafeInteger(total+n))return null;total+=n}return total}
export function exactMilli(v){if(typeof v!=="string"||!/^\d{1,9}(\.\d{1,3})?$/.test(v))throw Error("INVALID_QUANTITY");const [whole,fraction=""]=v.split(".");const n=Number(whole)*1000+Number(fraction.padEnd(3,"0"));if(!Number.isSafeInteger(n))throw Error("INVALID_QUANTITY");return n}

// Evidence policy: signature check is not an antivirus result. NAXA SECURITY evidence boundaries.
export function validEvidenceBytes(bytes,mime){if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>2097152)return false;const b=bytes;switch(mime){case "application/pdf":return b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70&&b[4]===45;case "image/jpeg":return b[0]===255&&b[1]===216&&b[2]===255;case "image/png":return [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);default:return false}}
// Only known screen IDs can be navigation targets. Authorization is checked separately.
export function knownTarget(target,ids){return typeof target==="string"&&Array.isArray(ids)&&ids.includes(target)}
// Preserve the distinction between observed qualifications and missing/invalid data.
export function referralMetrics(rows){if(!Array.isArray(rows))return null;const ids=new Set();let qualified=0;for(const x of rows){if(typeof x.id!=="string"||!x.id||ids.has(x.id)||typeof x.qualified!=="boolean")return null;ids.add(x.id);if(x.qualified)qualified++}return {total:ids.size,qualified,pending:ids.size-qualified,conversion:ids.size?qualified/ids.size*100:null}}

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
 for(const x of fields){if(typeof x!=="string"||!x.trim()||x.length>300||/[\u0000-\u001f\u007f]/.test(x)||secret.test(normalized(x)))return null}
 return "https://wa.me/"+phone+"?text="+encodeURIComponent(text);
}
