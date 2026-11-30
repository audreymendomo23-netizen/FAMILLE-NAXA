export function priorMonth(month){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error("month");let [y,m]=month.split("-").map(Number);if(--m===0){y--;m=12}return y+"-"+String(m).padStart(2,"0")}
const normalizeQuestion=q=>q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[\u064b-\u065f\u0670]/g,"").replace(/أ|إ|آ/g,"ا");
const topics=[["overdue",["impay","retard","overdue","arrear","متاخر","ɓooy"]],["vacancy",["vacan","occup","شاغ","مشغ","neɗɗo alaa","kuutoraaɗ"]],["expenses",["depens","charge","expense","نفق","kuutorgol ceede"]],["leases",["bail","lease","عقد","عقود","konngol"]],["forecast",["prev","forecast","prochain","next","توقع","القادم","lewru arooru"]],["compare",["compar","evol","تطور","مقارن","yerondir","seertugol"]],["margin",["marge","margin","rentabil","profit","هامش","ربح","keɓal miijo"]],["rent",["loyer","rent","ايجار","yoɓde cuudi"]]];
const blocked=["invente","confirme","effectue","supprime","execute","create payment","record payment","pay rent","invent","make payment","confirm payment","delete","ادفع","احذف","اكد"];
export function topic(question){if(typeof question!=="string"||question.length>240)return "unknown";const q=normalizeQuestion(question);if(blocked.some(k=>q.includes(k)))return "unknown";return topics.find(([,keys])=>keys.some(k=>q.includes(k)))?.[0]??"unknown"}
export function comparison(current,previous){if(!current||!previous||current.month===previous.month)throw Error("period");const delta={};for(const k of ["expected","allocated","overdue","expenses","indicative_margin"]){const read=x=>typeof x==="number"?x:typeof x==="string"&&/^-?\d+$/.test(x)?Number(x):NaN;const a=read(current[k]),b=read(previous[k]);if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||!Number.isSafeInteger(a-b))throw Error("number");delta[k]=a-b}return delta}

export function validateReport(report,month){
 const whole=x=>typeof x==="number"?x:typeof x==="string"&&/^-?\d+$/.test(x)?Number(x):NaN;
 if(!report||report.month!==month||!/^\d{4}-\d{2}-\d{2}$/.test(report.as_of??"")||report.method!=="due_cohort_not_cashflow"||typeof report.no_dues!=="boolean")throw Error("report");
 const keys=["expected","allocated","overdue","expenses","indicative_margin","units","occupied","vacant","expiring_30d","next_month_contractual"];
 const v=Object.fromEntries(keys.map(k=>[k,whole(report[k])]));
 if(keys.some(k=>!Number.isSafeInteger(v[k])||(k!=="indicative_margin"&&v[k]<0))||v.occupied+v.vacant!==v.units||v.allocated-v.expenses!==v.indicative_margin||v.overdue>v.expected||report.no_dues!==(v.expected===0))throw Error("report");
 return {...report,...v};
}
