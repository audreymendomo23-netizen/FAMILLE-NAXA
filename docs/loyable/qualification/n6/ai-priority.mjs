// Server-only provider. Never send identities, monetary values or free-form questions.
const codes=["arrears","vacancy","leases","expenses"];
const flags={arrears:"review_arrears",vacancy:"review_vacancy",leases:"review_expiring_leases",expenses:"review_expenses"};
export function eligiblePriorities(report){
 if(!report||report.method!=="due_cohort_not_cashflow"||!report.advice||codes.some(k=>typeof report.advice[flags[k]]!=="boolean"))throw Error("invalid_report");
 return codes.filter(k=>report.advice[flags[k]]===true);
}
export function createAiPriority({apiKey="",enabled=false,fetcher=fetch,model="gemini-2.5-flash-lite",now=Date.now}={}){
 // Local circuit breaker only; a durable shared budget is required before enabling production.
 let last=-Infinity;
 return async (report,reserve=async()=>false)=>{
  const eligible=eligiblePriorities(report),fallback={source:"deterministic",priorities:eligible};
  if(!enabled||!apiKey||eligible.length<2||!/^gemini-[a-z0-9.-]+$/.test(model)||now()-last<60000)return fallback;
  last=now();
  try{
   if(await reserve()!==true)return fallback;
   const response=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({contents:[{parts:[{text:"Order these generic property-management review categories by suggested operational priority. Return only a JSON array containing every supplied code exactly once. No new codes, facts or actions. Categories: "+JSON.stringify(eligible)}]}],generationConfig:{temperature:0,maxOutputTokens:128,responseMimeType:"application/json"}})});
   if(!response.ok)return fallback;
   const payload=await response.json(),candidate=payload?.candidates?.[0];
   if(candidate?.finishReason!=="STOP")return fallback;
   const values=JSON.parse(candidate.content.parts.map(p=>p.text??"").join(""));
   if(!Array.isArray(values)||values.length!==eligible.length||new Set(values).size!==eligible.length||values.some(v=>!eligible.includes(v)))return fallback;
   return {source:"gemini",priorities:values};
  }catch{return fallback}
 };
}
