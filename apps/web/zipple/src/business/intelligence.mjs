// Read-only planning on authorized ZIPPLE snapshots. No external AI, no automatic writes.
const whole=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const dayNumber=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const ms=Date.parse(s+"T00:00:00Z");return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===s?ms/86400000:NaN};
export function stockPlan(erp,today,days=7){
 const now=dayNumber(today);if(!Array.isArray(erp?.ingredients)||!Array.isArray(erp?.lots)||!Number.isFinite(now)||!Number.isInteger(days)||days<0||days>30)return null;
 const items=new Map();for(const i of erp.ingredients){if(!i||typeof i.id!=="string"||!i.id||items.has(i.id)||!whole(i.available_milli)||!whole(i.reorder_milli))return null;items.set(i.id,i)}
 const lotsSeen=new Set();for(const l of erp.lots){if(!l||typeof l.id!=="string"||!l.id||lotsSeen.has(l.id)||!items.has(l.ingredient_id)||!whole(l.remaining_milli)||(l.expires_on!=null&&!Number.isFinite(dayNumber(l.expires_on)))||(l.usable_until!=null&&!Number.isFinite(Date.parse(l.usable_until))))return null;lotsSeen.add(l.id)}
 const reorder=erp.ingredients.filter(i=>whole(i.available_milli)&&whole(i.reorder_milli)&&i.available_milli<=i.reorder_milli).map(i=>({id:i.id,name:i.name,unit:i.unit,available:i.available_milli,threshold:i.reorder_milli,shortfall:Math.max(0,i.reorder_milli-i.available_milli)}));
 const expiring=erp.lots.flatMap(l=>{const i=items.get(l.ingredient_id);if(!i||!whole(l.remaining_milli)||l.remaining_milli===0)return [];const date=dayNumber(l.expires_on);const timed=typeof l.usable_until==="string"?Date.parse(l.usable_until):NaN;const timedDay=Number.isFinite(timed)?Math.floor((timed+3600000)/86400000):Infinity;const expiry=Math.min(Number.isFinite(date)?date:Infinity,timedDay);if(!Number.isFinite(expiry)||expiry>now+days)return [];return [{id:l.id,name:i.name,unit:i.unit,lot:l.lot_label,qty:l.remaining_milli,days:expiry-now}]});
 return {reorder,expiring:expiring.sort((a,b)=>a.days-b.days)};
}
export function priceScenario(cost,price,target){
 if(!whole(cost)||!whole(price)||price===0||cost>2147483647||price>2147483647||!Number.isInteger(target)||target<0||target>=100)return null;
 const suggested=Math.ceil(cost*100/(100-target));
 if(suggested>2147483647)return null;
 return {margin:price-cost,marginPct:Math.round((price-cost)*10000/price)/100,suggested};
}
export function receivables(credit,today){
 if(!Array.isArray(credit?.sales)||!Number.isFinite(dayNumber(today)))return null;
 const seen=new Set();let due=0,late=0,count=0;
 for(const s of credit.sales){
  if(!s||!whole(s.balance_xaf)||!Number.isFinite(dayNumber(s.due_on)))return null;
  if(s.id!==undefined){if(typeof s.id!=="string"||!s.id||seen.has(s.id))return null;seen.add(s.id)}
  if(s.balance_xaf===0||s.due_on>today)continue;
  if(s.due_on===today)due+=s.balance_xaf;else late+=s.balance_xaf;
  count++;
  if(!Number.isSafeInteger(due)||!Number.isSafeInteger(late))return null;
 }
 return {due,late,count};
}
export function forecastBacktest(snapshot){
 const today=dayNumber(snapshot?.today),h=snapshot?.history_28;if(!Number.isFinite(today)||!Array.isArray(h)||h.length!==28)return null;
 const map=new Map();for(const r of h){const day=dayNumber(r?.day);if(!Number.isInteger(day)||day<today-28||day>=today||map.has(day)||!whole(r?.recorded_xaf))return null;map.set(day,r.recorded_xaf)}const values=Array.from({length:28},(_,i)=>map.get(today-28+i));
 if(!values.every(whole))return null;
 let error=0,actual=0;for(let i=7;i<28;i++){const sum=values.slice(i-7,i).reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(sum))return null;const predicted=sum/7;error+=Math.abs(predicted-values[i]);actual+=values[i];if(!Number.isSafeInteger(Math.round(error))||!Number.isSafeInteger(actual))return null}
 const nextSum=values.slice(-7).reduce((a,b)=>a+b,0);if(!Number.isSafeInteger(nextSum))return null;const next=nextSum/7;
 if(!Number.isSafeInteger(Math.round(error))||!Number.isSafeInteger(actual))return null;
 return {daily:Math.round(next),mae:Math.round(error/21),wape:actual>0?Math.round(error/actual*1000)/10:null,observations:21};
}

/** Estimate material cost using only the visible, non-expired lots, not a full production quote. */
export function recipePlan(erp,catalog,weighted,itemId,portions,change,today,now){
 if(!Array.isArray(erp?.recipes)||!Array.isArray(erp?.ingredients)||!Array.isArray(erp?.lots)||!Array.isArray(catalog?.items)||!Array.isArray(weighted?.rules)||!Number.isInteger(portions)||portions<1||portions>10000||!Number.isInteger(change)||change< -100||change>500||!Number.isFinite(dayNumber(today))||!Number.isFinite(now))return null;
 const unique=(rows,key)=>{const seen=new Set();return rows.every(r=>{if(!r||typeof r!=="object")return false;const v=r[key];if(v==null)return true;if(typeof v!=="string"||!v||seen.has(v))return false;seen.add(v);return true})};
 if(!unique(catalog.items,"id")||!unique(erp.ingredients,"id")||!unique(erp.lots,"id")||erp.recipes.some(r=>!r||typeof r.item_id!=="string"||typeof r.ingredient_id!=="string")||weighted.rules.some(r=>!r||typeof r.item_id!=="string"))return null;
 const item=catalog.items.find(i=>i.id===itemId),components=erp.recipes.filter(c=>c.item_id===itemId);
 if(new Set(components.map(c=>c.ingredient_id)).size!==components.length)return null;
 if(!item||!components.length||weighted.rules.some(r=>r.item_id===itemId))return null;
 const detail=[];let total=0;let complete=true;
 for(const c of components){
  const ingredient=erp.ingredients.find(i=>i.id===c.ingredient_id);
  if(!ingredient||!whole(c.qty_milli)||c.qty_milli===0||!whole(ingredient.available_milli))return null;
  const needed=c.qty_milli*portions;if(!Number.isSafeInteger(needed))return null;
  const relevant=erp.lots.filter(l=>l.ingredient_id===c.ingredient_id);if(relevant.some(l=>!whole(l.remaining_milli)||!whole(l.remaining_cost)||(l.expires_on!=null&&!Number.isFinite(dayNumber(l.expires_on)))||(l.usable_until!=null&&!Number.isFinite(Date.parse(l.usable_until)))))return null;
  const lots=relevant.filter(l=>whole(l.remaining_milli)&&l.remaining_milli>0&&whole(l.remaining_cost)&&(!l.expires_on||Number.isFinite(dayNumber(l.expires_on))&&l.expires_on>=today)&&(!l.usable_until||Number.isFinite(Date.parse(l.usable_until))&&Date.parse(l.usable_until)>now));
  const available=lots.reduce((n,l)=>n+l.remaining_milli,0),cost=lots.reduce((n,l)=>n+l.remaining_cost,0);
  const reliable=Number.isSafeInteger(available)&&Number.isSafeInteger(cost)&&available===ingredient.available_milli&&available>=needed&&available>0;
  const estimate=reliable?cost/available*needed:null;
  if(estimate===null)complete=false;else total+=estimate;
  detail.push({id:ingredient.id,name:ingredient.name,unit:ingredient.unit,needed,available:ingredient.available_milli,shortage:Math.max(0,needed-ingredient.available_milli),estimate:estimate===null?null:Math.round(estimate)});
 }
 const historical=(Array.isArray(erp.batches)?erp.batches:[]).filter(b=>b&&b.item_id===itemId&&whole(b.cost_xaf)&&whole(b.servings)&&b.servings>0).sort((x,y)=>String(y.created_at).localeCompare(String(x.created_at)))[0];
 const valid=complete&&Number.isSafeInteger(Math.round(total))&&Number.isSafeInteger(Math.round(total*(1+change/100)));
 const price=whole(item.price_xaf)?item.price_xaf:null;
 return {detail,basePrice:price,materialCost:valid?Math.round(total):null,unitCost:valid?Math.round(total/portions):null,scenarioUnit:valid?Math.round(total*(1+change/100)/portions):null,historicalUnit:historical?Math.round(historical.cost_xaf/historical.servings):null,historicalDate:historical?.created_at??null};
}
export function wasteSummary(expiry,braise,procurement,start,end){
 if(!Number.isFinite(dayNumber(start))||!Number.isFinite(dayNumber(end))||start>end)return null;
 const inPeriod=x=>{const timestamp=Date.parse(x);if(!Number.isFinite(timestamp))return false;const local=new Date(timestamp+3600000).toISOString().slice(0,10);return local>=start&&local<=end};
 const validRows=(rows,fields,predicate=()=>true)=>{if(!Array.isArray(rows)||rows.some(r=>!r||typeof r!=="object"||!predicate(r)||fields.some(k=>!whole(r[k]))))return null;return rows};
 const aggregate=(rows,fields)=>{if(rows===null)return null;const sums=Object.fromEntries(fields.map(k=>[k,0]));for(const row of rows)for(const key of fields){sums[key]+=row[key];if(!Number.isSafeInteger(sums[key]))return null}return sums};
 const losses=validRows(expiry?.losses,["loss_cost","servings"],x=>Number.isFinite(Date.parse(x.created_at)));
 const expired=losses===null?null:losses.filter(x=>inPeriod(x.created_at)),e=aggregate(expired,["loss_cost","servings"]);
 // Braise is cumulative, not period loss.
 const yields=validRows(braise?.yields,["loss_cost","discarded_servings"]),y=aggregate(yields,["loss_cost","discarded_servings"]);
 const batches=Array.isArray(expiry?.batches)&&expiry.batches.every(b=>b&&typeof b.expired==="boolean")?expiry.batches.filter(b=>b.expired):null;
 const atRisk=validRows(batches,["remaining_cost_xaf","remaining_servings"]),a=aggregate(atRisk,["remaining_cost_xaf"]);
 return {expired:e?{count:expired.length,servings:e.servings,cost:e.loss_cost}:null,braise:y?{servings:y.discarded_servings,cost:y.loss_cost}:null,atRisk:a?{count:atRisk.length,cost:a.remaining_cost_xaf}:null,inventory:whole(procurement?.loss_cost_xaf)?procurement.loss_cost_xaf:null};
}
export function workforceDay(planning,day){
 if(!Array.isArray(planning?.rows)||!Number.isFinite(dayNumber(day)))return null;
 const start=Date.parse(day+"T00:00:00+01:00"),end=start+86400000;
 if(planning.rows.some(r=>!r||typeof r.state!=="string"||(["open","in_progress","done"].includes(r.state)&&r.assignee_id&&(!Number.isFinite(Date.parse(r.starts_at))||!Number.isFinite(Date.parse(r.due_at))||Date.parse(r.due_at)<=Date.parse(r.starts_at)))))return null;
 const shifts=planning.rows.filter(r=>["open","in_progress","done"].includes(r.state)&&r.assignee_id&&Number.isFinite(Date.parse(r.starts_at))&&Number.isFinite(Date.parse(r.due_at))&&Date.parse(r.starts_at)<end&&Date.parse(r.due_at)>start&&Date.parse(r.due_at)>Date.parse(r.starts_at));
 const hours=Array.from({length:24},(_,h)=>({hour:h,staff:new Set(shifts.filter(r=>Date.parse(r.starts_at)<start+(h+1)*3600000&&Date.parse(r.due_at)>start+h*3600000).map(r=>r.assignee_id)).size}));
 return {shifts:shifts.length,people:new Set(shifts.map(r=>r.assignee_id)).size,hours};
}
export function anomalyReview(metrics){
 if(!metrics)return null;
 const rows=[];
 for(const [key,code,unit] of [["absolute_cash_variance_xaf","CASH","XAF"],["refunds_xaf","REFUNDS","XAF"],["credit_notes_xaf","CREDIT_NOTES","XAF"],["uncosted_receipts","COST","count"],["current_late_orders","LATE","count"]]){
  const value=metrics[key];rows.push({code,unit,value:whole(value)?value:null});
 }
 return rows;
}

// Adaptation of NAXA SERVICES PerformanceEngine.kt comparable period / delta logic.
// ZIPPLE's receipt history omits unobserved dates: never assume missing means zero.
export function comparableWeeks(snapshot){
 const today=dayNumber(snapshot?.today),history=snapshot?.history_28;
 if(!Number.isFinite(today)||!Array.isArray(history)||history.length>28)return null;
 const map=new Map();for(const row of history){const d=dayNumber(row?.day);if(!Number.isInteger(d)||d<today-28||d>=today||map.has(d)||!whole(row?.recorded_xaf))return null;map.set(d,row.recorded_xaf)}
 const values=Array.from({length:14},(_,i)=>map.get(today-14+i));
 if(!values.every(whole))return null;
 const previous=values.slice(0,7).reduce((a,b)=>a+b,0),actual=values.slice(7).reduce((a,b)=>a+b,0);
 if(!Number.isSafeInteger(previous)||!Number.isSafeInteger(actual))return null;
 const delta=actual-previous;return {actual,previous,delta,deltaPercent:previous>0?Math.round(delta/previous*10000)/100:null};
}

/** Weekly seasonality only, from observed same-weekday sales. No missing-day imputation.
 * Adaptation of NAXA SERVICES PerformanceEngine comparable-day logic.
 */
export function weekdayForecast(snapshot){
 const today=dayNumber(snapshot?.today),history=snapshot?.history_28;
 if(!Number.isFinite(today)||!Array.isArray(history)||history.length!==28)return null;
 const observed=new Map();
 for(const r of history){const day=dayNumber(r?.day);if(!Number.isInteger(day)||day<today-28||day>=today||observed.has(day)||!whole(r?.recorded_xaf))return null;observed.set(day,r.recorded_xaf)}
 const values=Array.from({length:28},(_,i)=>observed.get(today-28+i));
 if(!values.every(whole))return null;
 let error=0,actual=0;
 for(let i=14;i<28;i++){const sum=values[i-7]+values[i-14];if(!Number.isSafeInteger(sum))return null;error+=Math.abs(sum/2-values[i]);actual+=values[i];if(!Number.isSafeInteger(Math.round(error))||!Number.isSafeInteger(actual))return null}
 const next=values[0]+values[7]+values[14]+values[21];if(!Number.isSafeInteger(next))return null;
 return {daily:Math.round(next/4),mae:Math.round(error/14),wape:actual?Math.round(error/actual*1000)/10:null,observations:14};
}
/** Visible-lot FEFO estimate. No write, no stock reservation, no authoritative accounting cost. */
export function fefoEstimate(lots,available,needed,today,now){
 if(!Array.isArray(lots)||!whole(available)||!whole(needed)||needed<1||available<needed||!Number.isFinite(dayNumber(today))||!Number.isFinite(now))return null;
 const seen=new Set(),usable=[];
 for(const l of lots){
  if(!l||typeof l.id!=="string"||!l.id||seen.has(l.id)||!whole(l.remaining_milli)||!whole(l.remaining_cost))return null;
  seen.add(l.id);if(l.remaining_milli===0)continue;
  const day=l.expires_on?dayNumber(l.expires_on):Infinity;
  const timed=l.usable_until?Date.parse(l.usable_until):Infinity;
  if(Number.isNaN(day)||Number.isNaN(timed))return null;
  if(day<dayNumber(today)||timed<=now)continue;
  const expiry=Math.min(day===Infinity?Infinity:(day+1)*86400000-3600000,timed);
  const created=Date.parse(l.received_at??"");if(!Number.isFinite(created))return null;
  usable.push({l,expiry,created});
 }
 const total=usable.reduce((n,x)=>n+x.l.remaining_milli,0);if(!Number.isSafeInteger(total)||total!==available)return null;
 usable.sort((a,b)=>a.expiry-b.expiry||a.created-b.created||a.l.id.localeCompare(b.l.id));
 let left=needed,cost=0n;
 for(const {l} of usable){if(!left)break;const take=Math.min(left,l.remaining_milli);const q=BigInt(l.remaining_milli);cost+=(BigInt(l.remaining_cost)*BigInt(take)+q/2n)/q;left-=take}
 return left===0&&cost<=BigInt(Number.MAX_SAFE_INTEGER)?Number(cost):null;
}
/** Overlapping intervals, not adjacent intervals. Only records in the received authorized snapshot. */
export function shiftConflicts(rows,assignee,start,end){
 const a=Date.parse(start),b=Date.parse(end);
 if(!Array.isArray(rows)||typeof assignee!=="string"||!assignee||!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return null;
 return rows.filter(r=>r?.assignee_id===assignee&&["open","in_progress","done"].includes(r.state)&&Number.isFinite(Date.parse(r.starts_at))&&Number.isFinite(Date.parse(r.due_at))&&Date.parse(r.due_at)>Date.parse(r.starts_at)&&Date.parse(r.starts_at)<b&&Date.parse(r.due_at)>a).length;
}
