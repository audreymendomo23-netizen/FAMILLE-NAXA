// CAP-36: deterministic business signals plus constrained generative prioritization.
export function businessPlan(r,p,c){
 const read=(x,k)=>{const v=x?.[k];const n=typeof v==="number"?v:typeof v==="string"&&/^-?\d+$/.test(v)?Number(v):NaN;if(!Number.isSafeInteger(n)||(k!=="indicative_margin"&&n<0))throw Error("invalid:"+k);return n};
 const keys=["expected","allocated","overdue","expenses","indicative_margin","units","occupied","vacant","expiring_30d","next_month_contractual"];
 const validDay=d=>{if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const date=new Date(d+"T00:00:00Z");return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===d};
 const report=x=>{if(x?.method!=="due_cohort_not_cashflow"||!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month??"")||!validDay(x.as_of))throw Error("report");const v=Object.fromEntries(keys.map(k=>[k,read(x,k)]));if(v.occupied+v.vacant!==v.units||v.allocated-v.expenses!==v.indicative_margin||v.overdue>v.expected||x.no_dues!==(v.expected===0))throw Error("inconsistent");return v};
 const a=report(r), b=p?report(p):null;
 if(b){const [y,m]=r.month.split("-").map(Number),prior=(m===1?y-1:y)+"-"+String(m===1?12:m-1).padStart(2,"0");if(p.month!==prior||r.as_of!==p.as_of)throw Error("comparison period");}
 if(!c||c.month!==r.month)throw Error("context period");
 const n=Object.fromEntries(["urgent_requests","maintenance_requests","draft_listings","submitted_quotes"].map(k=>[k,read(c,k)]));
 if(n.urgent_requests>n.maintenance_requests)throw Error("context inconsistent");
 const items=[];const add=(code,level)=>items.push({code,level});
 if(n.urgent_requests>0)add("urgent_maintenance",3);
 if(a.overdue>0)add("arrears",a.expected>0&&a.overdue/a.expected>=.2?3:2);
 if(a.indicative_margin<0)add("negative_margin",3);
 if(a.expiring_30d>0)add("leases",2);
 if(n.submitted_quotes>0)add("quotes",2);
 if(a.vacant>0)add("vacancy",a.units>0&&a.vacant/a.units>=.25?2:1);
 if(a.expenses>a.allocated)add("expenses",2);
 if(n.maintenance_requests>n.urgent_requests)add("maintenance",1);
 if(n.draft_listings>0)add("marketplace",1);
 if(b&&r.month<r.as_of.slice(0,7)&&a.allocated<b.allocated)add("collection_decline",2);
 if(a.next_month_contractual<a.expected&&a.expected>0)add("forecast",1);
 if(a.expected===0)add("missing_dues",1);
 return {source:"deterministic",items:items.sort((x,y)=>y.level-x.level),period:r.month};
}
export async function enhanceBusinessPlan(plan,{apiKey="",enabled=false,reserve=async()=>false,fetcher=fetch,model="gemini-2.5-flash-lite"}={}){
 if(!enabled||!apiKey||plan.items.length<2||!/^gemini-[a-z0-9.-]+$/.test(model))return plan;
 try{
  const groups=[3,2,1].map(level=>plan.items.filter(x=>x.level===level).map(x=>x.code));
  if(!groups.some(g=>g.length>1))return plan;
  if(await reserve()!==true)return plan;
  const response=await fetcher("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({contents:[{parts:[{text:"Prioritize these generic property-management review codes inside each severity group. Keep groups in supplied order; return only a flat JSON array containing all supplied codes exactly once. Never create facts or actions. "+JSON.stringify(groups)}]}],generationConfig:{temperature:0,maxOutputTokens:256,responseMimeType:"application/json"}})});
  if(!response.ok)return plan;
  const j=await response.json(),c=j?.candidates?.[0];if(c?.finishReason!=="STOP")return plan;
  const order=JSON.parse(c.content.parts.map(x=>x.text??"").join("")),map=new Map(plan.items.map(x=>[x.code,x]));
  if(!Array.isArray(order)||order.length!==map.size||new Set(order).size!==map.size||order.some(x=>!map.has(x)))return plan;
  const items=order.map(x=>map.get(x));if(items.some((x,i)=>i&&x.level>items[i-1].level))return plan;
  return {...plan,source:"gemini",items};
 }catch{return plan}
}
