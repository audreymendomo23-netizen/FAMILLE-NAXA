import {cycleCostSummary} from './cycle-costs.mjs';
import {mountScientificEvidence} from './scientific-evidence-ui.mjs';
import {academyQuestions} from './knowledge.mjs';
export function mountLearningFlow(root,s,commit,enabled){
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const box=el('section');box.className='panel';box.append(el('h2','Academy — plans de formation par exploitation'),el('p','Évaluation locale liée à un apprenant déclaré, sans diplôme ni identité vérifiée.'));
 mountScientificEvidence(box,'academy');
 const field=(title,type='text')=>{const l=el('label',title),i=el('input');i.type=type;l.append(i);box.append(l);return i};
 const learner=field('Alias apprenant'),date=field('Date / échéance','date'),ref=field('Référence de formation');
 const button=(title,fn)=>{const b=el('button',title);b.type='button';b.disabled=!enabled;b.onclick=fn;box.append(b);return b};
 const send=(kind,farmId,entityId,expectedVersion,p)=>commit({id:crypto.randomUUID(),kind,farmId,entityId,expectedVersion,payload:{date:date.value,reference:ref.value,...p}});
 for(const f of s.farms){
  box.append(el('h3',f.name));
  for(const q of academyQuestions)button('Planifier '+q.topic,()=>send('learningflow.plan',f.id,crypto.randomUUID(),0,{topic:q.topic,learner:learner.value}));
  for(const p of (s.studyPlans??[]).filter(x=>x.farmId===f.id)){
   const attempts=(s.planAttempts??[]).filter(x=>x.farmId===f.id&&x.planId===p.id),last=attempts.at(-1),q=academyQuestions.find(x=>x.topic===p.topic);
   box.append(el('p',p.learner+' · '+p.topic+' · '+(p.completedDate?'Achevé le '+p.completedDate:'Échéance '+p.due)),el('p',attempts.length+' tentative(s) · '+(last?last.correct?'Dernière réponse correcte':'À revoir':'Non évalué')));
   if(!p.completedDate&&q){box.append(el('p',q.question));q.choices.forEach((choice,i)=>button(choice,()=>send('learningflow.assess',f.id,crypto.randomUUID(),p.version,{planId:p.id,answer:i})));const b=button('Clôturer après évaluation',()=>send('learningflow.assessedComplete',f.id,p.id,p.version,{}));b.disabled=!enabled||!last?.correct;}
  }
 }
 const lab=el('h2','Laboratoire — propositions à examiner');box.append(lab,el('p','Une expérience mesurée clôturée peut donner lieu à un brouillon local. Aucun résultat n’est promu automatiquement en recommandation ou opération de production.'));
 const labNote=field('Objet de la proposition expérimentale');
 for(const e of (s.experiments??[]).filter(x=>x.status==='closed'&&x.closureMode==='declared_measurements'))for(const cy of s.cycles.filter(x=>x.farmId===e.farmId&&x.status==='active')){
  if(!(s.labProposals??[]).some(x=>x.farmId===e.farmId&&x.experimentId===e.id&&x.cycleId===cy.id))button('Préparer un brouillon pour '+cy.crop,()=>send('exchange.labProposal',e.farmId,crypto.randomUUID(),0,{experimentId:e.id,cycleId:cy.id,note:labNote.value,confirm:true}));
 }
 for(const x of s.labProposals??[])box.append(el('p',x.note+' · '+x.reference+' · examen nécessaire, sans effet sur la production'));
 const section=el('h2','Coach — installation et suivi réel déclaré');box.append(section);
 for(const project of (s.coach??[]).filter(x=>x.farmId==='personal')){
  const link=(s.coachLinks??[]).find(x=>x.projectId===project.id);
  box.append(el('h3',project.goal+' · étape '+project.stage+'/12'));
  if(!link&&project.stage>=7){for(const cy of s.cycles)button('Relier à '+(s.farms.find(f=>f.id===cy.farmId)?.name??'')+' / '+cy.crop,()=>send('learningflow.coachLink',cy.farmId,crypto.randomUUID(),0,{projectId:project.id,cycleId:cy.id}));}
  if(link){const cy=s.cycles.find(x=>x.farmId===link.farmId&&x.id===link.cycleId),v=cycleCostSummary(s,link.farmId,link.cycleId);if(!cy||!v)continue;
   box.append(el('p','Cycle '+cy.crop+' · '+link.reference+' · '+cy.status),el('p','Suivi : '+s.events.filter(e=>e.farmId===cy.farmId&&e.cycleId===cy.id&&e.type==='observation').length+' observations ; '+(s.cases??[]).filter(e=>e.farmId===cy.farmId&&e.cycleId===cy.id).length+' dossiers Doctor'),el('p','Récolte '+v.harvestG+' g · valeur livrée '+v.deliveredXaf+' FCFA'),el('p','Solde indicatif '+v.indicativeDifferenceXaf+' FCFA, non assimilable au bénéfice'),el('p','Ces éléments éclairent les étapes de suivi, récolte, vente et bilan ; aucun avancement automatique.'));
  }
 }root.append(box);
}
