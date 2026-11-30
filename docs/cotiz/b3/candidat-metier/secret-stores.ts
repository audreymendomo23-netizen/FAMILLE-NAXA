// Pure candidate domain adapter: all durable stores remain separate. No route or deployment.
type Rpc=(action:string,args:Record<string,unknown>)=>Promise<unknown>;
type Hex=string;
const hex=(x:Uint8Array)=>Array.from(x,v=>v.toString(16).padStart(2,"0")).join("");
function unhex(x:string){if(!/^(?:[a-f0-9]{2})+$/.test(x))throw Error("invalid_hex");return Uint8Array.from(x.match(/../g)!,s=>parseInt(s,16))}
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid_response");return v as Record<string,unknown>}
export function authoritativeIssuer(rpc:Rpc,keyFor:(keyId:string)=>Promise<CryptoKey>,blindSign:(key:CryptoKey,blind:Uint8Array)=>Promise<Uint8Array>){
 return async(input:{election:string;round:number;member:string;session:string;blind:Uint8Array})=>{
  const args={p_actor:input.member,p_session:input.session,p_election:input.election,p_round:input.round,p_blind:"\\x"+hex(input.blind)};
  const reservation=obj(await rpc("cz_b3_secret_reserve",args));
  if(typeof reservation.signature==="string")return unhex(reservation.signature);
  if(typeof reservation.key_id!=="string")throw Error("invalid_key_id");
  const sig=await blindSign(await keyFor(reservation.key_id),input.blind);
  const stored=await rpc("cz_b3_secret_finish",{...args,p_signature:"\\x"+hex(sig)});
  if(typeof stored!=="string")throw Error("invalid_signature");
  return unhex(stored);
 };
}
export function anonymousCollector(rpc:Rpc){
 return {insertOnce:async(input:{scope:{election:string;round:number;cohort:string};spent:string;ciphertext:Uint8Array})=>{
   const receipt=await rpc("cz_b3_anonymous_insert",{p_election:input.scope.election,p_round:input.scope.round,p_cohort:input.scope.cohort,p_spent:input.spent,p_ciphertext:"\\x"+hex(input.ciphertext)});
   if(typeof receipt!=="string")throw Error("invalid_receipt");return {receipt};
 }};
}
type Cohort={eligible:number;minimum:number;weight:number;valid:number;invalid:number;counts:Readonly<Record<string,number>>};
export function aggregateAll(cohorts:readonly Cohort[]){
 if(!cohorts.length)throw Error("missing_cohorts");
 let eligiblePersons=0,eligibleWeight=0,castPersons=0,castWeight=0,invalid=0;
 const byChoicePersons:Record<string,number>=Object.create(null),byChoiceWeight:Record<string,number>=Object.create(null);
 for(const c of cohorts){
  if(![c.eligible,c.minimum,c.weight,c.valid,c.invalid].every(Number.isSafeInteger)||c.minimum<2||c.eligible<c.minimum||c.weight<1||c.valid<0||c.invalid<0||c.valid+c.invalid>c.eligible)throw Error("invalid_cohort");
  // Do not disclose results when participation within any weight cohort is too small.
  if(c.valid>0&&c.valid<c.minimum)return {state:"privacy_hold" as const};
  let total=0;
  for(const [choice,weight] of Object.entries(c.counts)){
   if(!Number.isSafeInteger(weight)||weight<0||weight%c.weight!==0)throw Error("invalid_aggregate");
   total+=weight;byChoiceWeight[choice]=(byChoiceWeight[choice]||0)+weight;byChoicePersons[choice]=(byChoicePersons[choice]||0)+weight/c.weight;
  }
  if(total!==c.valid*c.weight)throw Error("aggregate_mismatch");
  eligiblePersons+=c.eligible;eligibleWeight+=c.eligible*c.weight;castPersons+=c.valid;castWeight+=total;invalid+=c.invalid;
 }
 // No per-cohort results leave this function. A separate disclosure review still must address inference/differencing.
 return {state:"aggregate_candidate" as const,eligiblePersons,eligibleWeight,castPersons,castWeight,invalid,byChoicePersons,byChoiceWeight};
}
export function assessAggregate(a:ReturnType<typeof aggregateAll>,policy:{quorumBasis:"persons"|"weight";majorityBasis:"persons"|"weight";quorumPercent:number;majorityPercent:number;countBlank:boolean;countAbstain:boolean;firstRoundConclusive:boolean;round:1|2;rounds:1|2}){
 if(a.state!=="aggregate_candidate")return a;
 if(![policy.quorumPercent,policy.majorityPercent].every(n=>Number.isFinite(n)&&n>=0&&n<=100))throw Error("missing_rules");
 if(a.invalid>0)return {state:"review_invalid_ballots" as const};
 const total=policy.quorumBasis==="persons"?a.eligiblePersons:a.eligibleWeight,cast=policy.quorumBasis==="persons"?a.castPersons:a.castWeight;
 const quorum=total>0&&cast*100>=total*policy.quorumPercent;
 const counts=policy.majorityBasis==="persons"?a.byChoicePersons:a.byChoiceWeight;
 const denominator=Object.entries(counts).filter(([k])=>k!=="blank"&&k!=="abstain"||k==="blank"&&policy.countBlank||k==="abstain"&&policy.countAbstain).reduce((n,[,v])=>n+v,0);
 const ranked=Object.entries(counts).filter(([k])=>k!=="blank"&&k!=="abstain").sort((a,b)=>b[1]-a[1]);
 const first=ranked[0],second=ranked[1];
 const winner=quorum&&denominator>0&&first&&first[1]>(second?.[1]||0)&&first[1]*100>=denominator*policy.majorityPercent&&(policy.round!==1||policy.rounds===1||policy.firstRoundConclusive)?first[0]:null;
 return {state:"result_candidate" as const,quorum,denominator,winner,requiresRunoff:!winner&&quorum&&policy.round===1&&policy.rounds===2};
}
