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
