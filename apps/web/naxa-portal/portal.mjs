import {advise,normalize,tariffs,estimate} from './catalogue.mjs';import {tr,localizedPath} from './i18n.mjs';
const lang=document.documentElement.lang,T=s=>tr(s,lang),url=s=>localizedPath(s,lang);
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
const search=document.querySelector('#catalogue-search');
if(search){const rows=[...document.querySelectorAll('#catalogue .directory-row')],count=document.querySelector('#catalogue-count');const filter=document.querySelector('#sector-filter');const run=()=>{let n=0;const words=normalize(search.value).split(/\s+/).filter(Boolean);for(const row of rows){row.hidden=(filter.value!=='all'&&row.dataset.sector!==filter.value)||!words.every(w=>normalize(row.dataset.search).includes(w));if(!row.hidden)n++;}count.textContent=n?n+' '+T(n===1?'solution':'solutions'):T('Aucune solution trouvée.');};search.addEventListener('input',run);filter.addEventListener('change',run);}
const builder=document.querySelector('#builder');
if(builder)builder.hidden=false;
if(builder)builder.addEventListener('submit',event=>{event.preventDefault();const target=document.querySelector('#recommendations'),data=new FormData(builder),list=advise(data.getAll('sector'),data.getAll('need'),Number(data.get('sites')));target.replaceChildren(el('h2',T('Vos recommandations')));if(!list.length){target.append(el('p',T('Sélectionnez au moins une activité.')));return;}
const period=el('select');period.id='estimate-period';for(const [value,label] of [['monthly','Mensuel'],['annual','Annuel']]){const option=el('option',T(label));option.value=value;period.append(option);}const periodLabel=el('label',T('Estimation'));periodLabel.htmlFor=period.id;target.append(periodLabel,period);
const ul=el('ul');ul.className='directory';const inputs=[];
for(const p of list){const li=el('li');li.className='directory-row';const a=el('a');a.href=url('/solutions/'+p.slug+'/');a.append(el('strong',p.name),el('span',T(p.description)));li.append(a,el('p',T(p.optional?'Complément selon vos besoins':'Solution liée à votre activité')));const sel=el('select');sel.id='plan-'+p.slug;const label=el('label',T('Choisir une offre')+' — '+p.name);label.htmlFor=sel.id;const empty=el('option',T('Choisir une offre'));empty.value='';sel.append(empty);for(const plan of tariffs[p.slug]?.plans??[]){const opt=el('option',plan.name);opt.value=plan.name;sel.append(opt);}sel.disabled=p.optional||!tariffs[p.slug];const include=el('input');include.type='checkbox';include.checked=!p.optional;include.id='include-'+p.slug;const includeLabel=el('label',T('Inclure cette solution'));includeLabel.htmlFor=include.id;includeLabel.prepend(include);includeLabel.className='check';li.append(includeLabel,label,sel);ul.append(li);inputs.push({slug:p.slug,sel,include});}
const summary=el('textarea');summary.id='builder-summary';summary.readOnly=true;summary.rows=6;const summaryLabel=el('label',T('Récapitulatif à partager'));summaryLabel.htmlFor=summary.id;const output=el('p');output.id='estimate-result';output.setAttribute('aria-live','polite');const update=()=>{const choices=inputs.filter(x=>x.include.checked).map(({slug,sel})=>({slug,plan:sel.value}));summary.value=choices.map(c=>list.find(p=>p.slug===c.slug).name+(c.plan?' — '+c.plan:'')).join('\n');if(!choices.length){output.textContent=T('Sélectionnez au moins une solution.');return;}const r=estimate(choices,period.value);output.textContent=r.total===null?T('Total non calculable : offre, tarif ou chevauchement à vérifier.'):T('Total indicatif')+' : '+new Intl.NumberFormat(lang==='en'?'en-GB':'fr-FR').format(r.total)+' FCFA';summary.value+='\n'+T(period.value==='annual'?'Annuel':'Mensuel')+' — '+output.textContent+'\n'+T('Nombre de sites')+' : '+data.get('sites');};for(const {sel,include} of inputs){sel.addEventListener('change',update);include.addEventListener('change',()=>{sel.disabled=!include.checked||!tariffs[inputs.find(x=>x.sel===sel).slug];update();});}period.addEventListener('change',update);target.append(ul,output,summaryLabel,summary,el('p',T('Recommandations indicatives. Les tarifs et disponibilités doivent être confirmés.')));update();});
const enquiry=document.querySelector('#enquiry');if(enquiry){enquiry.hidden=false;enquiry.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(enquiry);document.querySelector('#prepared').value=T('Produit concerné')+': '+document.querySelector('#contact-product').selectedOptions[0].textContent+'\n'+T('Nom')+': '+d.get('name')+'\n'+T('Adresse e-mail')+': '+d.get('email')+'\n\n'+T('Message')+':\n'+d.get('message');document.querySelector('#enquiry-output').hidden=false;});document.querySelector('#copy-enquiry').addEventListener('click',async()=>{const field=document.querySelector('#prepared');try{await navigator.clipboard.writeText(field.value);document.querySelector('#copy-result').textContent=T('Texte copié.');}catch{field.select();document.querySelector('#copy-result').textContent=T('Copiez le texte manuellement.');}});}

const faq=document.querySelector('#faq-search');if(faq){const entries=[...document.querySelectorAll('#faq-list details')],status=document.querySelector('#faq-count');faq.addEventListener('input',()=>{let n=0;for(const q of entries){q.hidden=!normalize(q.textContent).includes(normalize(faq.value));if(!q.hidden)n++;}status.textContent=n?n+' '+T(n===1?'question':'questions'):T('Aucune question trouvée.');});}

const academy=document.querySelector('#academy-search');if(academy){const rows=[...document.querySelectorAll('#academy-guides li')],status=document.querySelector('#academy-count');academy.addEventListener('input',()=>{let n=0;for(const row of rows){row.hidden=!normalize(row.textContent).includes(normalize(academy.value));if(!row.hidden)n++;}status.textContent=n?n+' '+T(n===1?'guide':'guides'):T('Aucun guide trouvé.');});}

const track=document.querySelector('.showcase-track');if(track){const links=[...document.querySelectorAll('.showcase-nav a')];const panels=[...track.children];const update=()=>{let closest=panels.reduce((a,b)=>Math.abs(b.getBoundingClientRect().left-track.getBoundingClientRect().left)<Math.abs(a.getBoundingClientRect().left-track.getBoundingClientRect().left)?b:a);links.forEach(a=>a.getAttribute('href')==='#'+closest.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));};links.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const panel=document.getElementById(a.hash.slice(1));if(panel){track.scrollTo({left:panel.offsetLeft-track.firstElementChild.offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}}));track.addEventListener('scroll',update,{passive:true});update();}
// Individual editorial reveals, adapted from the approved CEO site.
// Different start times; softer motion, no layout changes or nested animations.
(()=>{
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches||!('IntersectionObserver' in window)||typeof Element.prototype.animate!=='function')return;
  const DURATION=750, STAGGER=180, SHIFT=8;
  const candidates=[...document.querySelectorAll('main h1,main h2,main h3,main p,main figure,main .directory-row,main .sector-row,main .guide-list>li,main details,main .action,main .showcase-nav a,main .product-logo')]
    .filter(el=>!el.closest('form,[aria-live],[role="status"]'));
  const targets=candidates.filter(el=>!candidates.some(parent=>parent!==el&&parent.contains(el)));
  const pending=new Map(), running=new Map();
  let observer, timer=0, frame=0, nextStart=0, disabled=false;
  const visible=el=>{
    if(el.closest('[hidden]'))return false;
    const r=el.getBoundingClientRect();
    const top=Math.max(0,document.querySelector('.site-header')?.getBoundingClientRect().bottom||0);
    if(!(r.width>0&&r.height>0&&r.bottom>top&&r.top<innerHeight&&r.right>0&&r.left<innerWidth))return false;
    const track=el.closest('.showcase-track');
    if(!track)return true;
    const t=track.getBoundingClientRect();
    return r.right>t.left&&r.left<t.right&&r.bottom>t.top&&r.top<t.bottom;
  };
  const showNow=el=>{
    const a=pending.get(el)||running.get(el);
    pending.delete(el);running.delete(el);observer?.unobserve(el);
    a?.cancel();
  };
  function disable(){
    if(disabled)return;
    disabled=true;clearTimeout(timer);if(frame)cancelAnimationFrame(frame);
    observer?.disconnect();
    for(const el of [...pending.keys(),...running.keys()])showNow(el);
    window.removeEventListener('scroll',schedule,true);
    window.removeEventListener('resize',schedule);
    document.removeEventListener('focusin',onFocus);
    motion.removeEventListener?.('change',onMotion);
  }
  function onMotion(){if(motion.matches)disable();}
  function onFocus(e){for(const el of [...pending.keys(),...running.keys()])if(el.contains(e.target))showNow(el);}
  function schedule(){
    if(disabled||frame)return;
    frame=requestAnimationFrame(()=>{frame=0;pump()});
  }
  function pump(){
    if(disabled)return;
    if(motion.matches){disable();return;}
    clearTimeout(timer);timer=0;
    for(const el of running.keys())if(!visible(el))showNow(el);
    const next=targets.find(el=>pending.has(el)&&visible(el));
    if(!next)return;
    const now=performance.now();
    if(now<nextStart){timer=setTimeout(schedule,Math.max(16,nextStart-now));return;}
    const a=pending.get(next);pending.delete(next);running.set(next,a);observer.unobserve(next);
    a.onfinish=()=>{if(running.get(next)===a){running.delete(next);a.cancel();}};
    a.play();nextStart=now+STAGGER;
    timer=setTimeout(schedule,STAGGER);
  }
  try{
    observer=new IntersectionObserver(schedule,{threshold:0});
    for(const el of targets){
      // The paused effect keeps the underlying DOM and focus order intact.
      const a=el.animate([{opacity:0,transform:'translateY('+SHIFT+'px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:DURATION,easing:'cubic-bezier(.25,.46,.45,.94)',fill:'both'});
      pending.set(el,a);a.pause();a.currentTime=0;observer.observe(el);
    }
    window.addEventListener('scroll',schedule,{capture:true,passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    document.addEventListener('focusin',onFocus);
    motion.addEventListener?.('change',onMotion);
    schedule();
  }catch(error){disable();}
})();

