import {academyQuestions} from './knowledge.mjs';
export function mountLearningFlow(root,s,commit,enabled){
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const box=el('section');box.className='panel';box.append(el('h2','Academy — plans de formation par exploitation'),el('p','Évaluation locale liée à un apprenant déclaré, sans diplôme ni identité vérifiée.'));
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
 }root.append(box);
}
