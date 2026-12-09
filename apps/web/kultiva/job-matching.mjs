// Voluntary local lookup, not candidate scoring or automated recruitment.
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=120;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const key=x=>x.trim().normalize('NFC').toLowerCase();
export function localJobMatches(s,farmId,p){
 const empty=status=>({status,rows:[],externalAction:false});
 if(p?.consent!==true)return empty('consent_required');
 if(!s.farms.some(x=>x.id===farmId)||!label(p.skill)||!label(p.location)||!day(p.available))return empty('invalid');
 const rows=[];
 for(const j of (s.jobs??[]).filter(x=>x.farmId===farmId&&x.status==='draft_local')){
  const remaining=j.slots-(s.applications??[]).filter(x=>x.farmId===farmId&&x.jobId===j.id&&x.status==='shortlisted').length;
  if(remaining<=0||p.available>j.start||!key(j.title).includes(key(p.skill))||key(j.location)!==key(p.location))continue;
  rows.push({id:j.id,title:j.title,location:j.location,remaining,reasons:['Compétence présente dans l’intitulé','Localité identique','Disponibilité avant ou au début','Places non présélectionnées']});
 }
 rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return {status:'local_only',rows,externalAction:false};
}
