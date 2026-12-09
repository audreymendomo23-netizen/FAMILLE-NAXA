import {costSources,cycleCostSummary} from './cycle-costs.mjs';
export function mountCycleCosts(root,s,commit,enabled){
 const el=(tag,t)=>{const n=document.createElement(tag);if(t)n.textContent=t;return n};
 const box=el('section');box.className='panel';box.append(el('h2','Coûts analytiques par cycle'),el('p','Affectation d’une écriture manuelle de coût indirect distinct des dépenses déjà déclarées. Pas de nouvelle écriture comptable. Le solde indicatif exclut les charges non saisies et ne prouve ni bénéfice ni encaissement.'));
 const field=(title,type)=>{const l=el('label',title),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const date=field('Date d’affectation','date'),ref=field('Référence analytique','text'),amount=field('Coût à affecter FCFA','number'),confirm=field('Je déclare que ce coût est distinct des dépenses directes déjà saisies','checkbox');
 for(const f of s.farms){
  box.append(el('h3',f.name));const entries=costSources(s,f.id);
  for(const cy of s.cycles.filter(x=>x.farmId===f.id)){
   const v=cycleCostSummary(s,f.id,cy.id);
   box.append(el('p',cy.crop+' · livré '+v.deliveredXaf+' FCFA · dépenses '+v.directXaf+' · coûts indirects '+v.indirectXaf+' · différence indicative '+v.indicativeDifferenceXaf+' FCFA'));
   if(v.excludedAllocations)box.append(el('p',v.excludedAllocations+' affectations exclues (source contrepassée ou indisponible)'));
   for(const e of entries.filter(x=>BigInt(x.remainingXaf)>0n)){const b=el('button','Affecter '+e.reference+' à '+cy.crop+' (reste '+e.remainingXaf+' FCFA)');b.type='button';b.disabled=!enabled;b.onclick=()=>commit({id:crypto.randomUUID(),entityId:crypto.randomUUID(),kind:'costallocation.assign',farmId:f.id,expectedVersion:0,payload:{entryId:e.id,cycleId:cy.id,amountXaf:Number(amount.value),date:date.value,reference:ref.value,confirmDistinct:confirm.checked}});box.append(b);}
  }
 }root.append(box);
}
