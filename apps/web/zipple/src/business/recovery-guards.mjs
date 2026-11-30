// Adaptation of NAXA FAQ, NAXA SERVICES compensation checks and BOOTIK integer stock parsing.
const normalized=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function matchesHelp(text,query){const words=normalized(query).split(/\s+/).filter(Boolean);const hay=normalized(text);return words.every(w=>hay.includes(w))}
export function exactInteger(v){if(typeof v==="string"&&/^\d{1,15}$/.test(v))v=Number(v);return Number.isSafeInteger(v)&&v>=0?v:null}
export function approvedCompensation(rows){if(!Array.isArray(rows))return null;let total=0;for(const x of rows){if(x.state!=="approved"||x.kind==="absence")continue;const n=exactInteger(x.amount_xaf);if(!["bonus","commission","advance"].includes(x.kind)||n===null||n<1||n>2147483647||!Number.isSafeInteger(total+n))return null;total+=n}return total}
export function exactMilli(v){if(typeof v!=="string"||!/^\d{1,9}(\.\d{1,3})?$/.test(v))throw Error("INVALID_QUANTITY");const [whole,fraction=""]=v.split(".");const n=Number(whole)*1000+Number(fraction.padEnd(3,"0"));if(!Number.isSafeInteger(n))throw Error("INVALID_QUANTITY");return n}
