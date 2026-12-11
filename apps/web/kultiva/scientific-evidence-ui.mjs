// Local, read-only scientific references. Never submit private farm data or generate advice.
const consumers=[['doctor_ia','Doctor IA'],['coach_ia','Coach IA'],['academy','Academy'],['laboratory','Laboratoire'],['farm_twin','Farm Twin'],['experts','Experts'],['library','Bibliothèque']];
const clean=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]{2,}/g)??[];
const stop=new Set('le la les un une des du de et en pour dans sur au aux avec par est ce qui que quoi comment quel quelle the a an of and in to for on with is are how what which'.split(' '));
const terms=s=>clean(s).filter(x=>!stop.has(x));
export function searchEvidence(pack,q,consumer='library'){
 if(!consumers.some(([k])=>k===consumer)||typeof q!=='string'||q.length>300||!q.trim()||pack?.schema!==1||pack.scientificValidation!==false||pack.adviceAuthorized!==false||pack.generationEnabled!==false||!Array.isArray(pack.sources)||!Array.isArray(pack.fragments))return [];
 const words=new Set(terms(q));if(!words.size)return [];
 const phrase=' '+terms(q).join(' ')+' ',uris=new Set(pack.labels.filter(n=>n.labels.some(l=>{const k=terms(l.label).join(' ');return k&&phrase.includes(' '+k+' ')})).map(n=>n.uri));
 const ranked=[];
 for(const f of pack.fragments){const s=pack.sources[f.source];if(!s||!/^10\.\d{4,9}\/\S+$/.test(s.doi)||typeof f.text!=='string')continue;const ts=new Set(terms(s.title+' '+f.section+' '+f.text));const score=[...words].filter(w=>ts.has(w)).length+2*f.agrovoc.filter(u=>uris.has(u)).length;if(score>0)ranked.push({source:s,fragment:f,score})}
 ranked.sort((a,b)=>b.score-a.score||(a.fragment.id<b.fragment.id?-1:1));const seen=new Map(),out=[];for(const row of ranked){const d=row.source.doi,n=seen.get(d)??0;if(n>=2)continue;seen.set(d,n+1);out.push(row);if(out.length===6)break}return out;
}
let pending;
function load(){if(!pending)pending=fetch('./scientific-data/evidence.json',{credentials:'same-origin',redirect:'error'}).then(r=>{if(!r.ok)throw Error('unavailable');return r.json()}).catch(e=>{pending=null;throw e});return pending}
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
export function mountScientificEvidence(host){
 const panel=el('section');panel.className='panel';panel.append(el('h2','Bibliothèque scientifique — preuves'),el('p','Extraits de recherche non validés pour un conseil ou un diagnostic. Recherche locale, aucune donnée d’exploitation transmise.'));
 const form=el('form'),label=el('label','Module'),select=el('select');select.setAttribute('aria-label','Module scientifique');for(const [k,n] of consumers){const o=el('option',n);o.value=k;select.append(o)}select.value='library';label.append(select);
 const qlabel=el('label','Question scientifique'),q=el('input');q.maxLength=300;q.required=true;q.setAttribute('aria-label','Question scientifique');qlabel.append(q);const go=el('button','Rechercher les preuves');go.type='submit';const results=el('div');results.setAttribute('aria-live','polite');form.append(label,qlabel,go);panel.append(form,results);host.append(panel);
 form.onsubmit=async e=>{e.preventDefault();go.disabled=true;results.replaceChildren(el('p','Recherche…'));try{const p=await load(),rows=searchEvidence(p,q.value,select.value);results.replaceChildren();if(!rows.length)results.append(el('p','Aucune preuve trouvée. Aucun conseil automatique.'));for(const r of rows){const card=el('article');card.className='panel';const link=el('a',r.source.title);link.href='https://doi.org/'+r.source.doi;link.target='_blank';link.rel='noopener noreferrer';card.append(link,el('p',r.fragment.text),el('p',r.source.authors.join(', ')+' · '+r.source.license),el('small','Revue indépendante requise · '+r.fragment.section));results.append(card)}}catch{results.replaceChildren(el('p','Corpus scientifique indisponible. Réessayez après synchronisation.'))}finally{go.disabled=false}};
}
