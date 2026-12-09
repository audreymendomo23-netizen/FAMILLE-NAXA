import {workforceSummary} from './workforce.mjs';
export function mountWorkforce(root,s,commit,enabled){
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const box=el('section');box.className='panel';box.append(el('h2','Pointage des équipes agricoles'),el('p','Pointage local consenti, sans GPS ni paie automatique. Créer et examiner un collaborateur dans le registre local avant de pointer.'));
 const staff=el('select');staff.setAttribute('aria-label','Collaborateur à pointer');for(const x of (s.launchDossiers??[]).filter(x=>x.domain==='staff'&&x.status==='reviewed_local'&&x.staffStatus!=='suspended'&&x.fields.f3===true)){const o=el('option',x.fields.f0+' · '+(s.farms.find(f=>f.id===x.farmId)?.name??''));o.value=x.id;staff.append(o)}box.append(staff);
 const field=(label,type)=>{const l=el('label',label),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const date=field('Date du pointage','date'),start=field('Début','time'),end=field('Fin','time'),ref=field('Référence du pointage','text'),consent=field('Consentement déclaré','checkbox');
 const minutes=x=>/^\d\d:\d\d$/.test(x)?Number(x.slice(0,2))*60+Number(x.slice(3)):NaN;
 const b=el('button','Enregistrer le pointage');b.type='button';b.disabled=!enabled||!staff.value;b.onclick=()=>{const x=(s.launchDossiers??[]).find(x=>x.id===staff.value&&x.domain==='staff');if(!x)return;commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),farmId:x.farmId,kind:'workforce.attendance',expectedVersion:0,payload:{staffId:x.id,date:date.value,start:minutes(start.value),end:minutes(end.value),reference:ref.value,consent:consent.checked}})};box.append(b);
 for(const f of s.farms){const t=workforceSummary(s,f.id);box.append(el('p',f.name+' · '+t.minutes+' minutes · '+t.records+' pointages non vérifiés'));for(const r of (s.attendance??[]).filter(x=>x.farmId===f.id))box.append(el('p',r.date+' · '+(s.launchDossiers??[]).find(x=>x.id===r.staffId)?.fields.f0+' · '+(r.end-r.start)+' min · '+r.reference));}root.append(box);
}
