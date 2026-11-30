import {fetchBeacon} from 'drand-client';
import {ed25519} from '@noble/curves/ed25519';
const VERSION='COTIZ-DRAW-v1',CHAIN={public_key:'868f005eb8e6e4ca0a47c8a77ceaa5309a47978a7c71bc5cce96366b5d7a569937c529eeda66c7293784a9402801af31',period:30,genesis_time:1595431050,hash:'8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce',groupHash:'176f93498eac9ca337150b46d21dd58673ea4e3581185f869672e59fa4cb390a',schemeID:'pedersen-bls-chained',metadata:{beaconID:'default'}};
const enc=new TextEncoder(),bytes=v=>enc.encode(JSON.stringify(v)),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join(''),unhex=s=>Uint8Array.from(s.match(/../g)||[],v=>parseInt(v,16));
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b)),digest=v=>hash(bytes(v)),base64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ensure=(ok,message)=>{if(!ok)throw Error(message)};
const roundTime=r=>(CHAIN.genesis_time+(r-1)*CHAIN.period)*1000;
const commitment=m=>digest([VERSION,'COMMIT',m.chain,m.group,m.cycle,m.rulesHash,m.rule,m.frozenAt,m.round,m.entries,m.trustHash]);
const spki=pem=>decode(pem.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,''));
const fingerprint=pem=>hash(spki(pem));
const p256={name:'ECDSA',namedCurve:'P-256'},p256Sign={name:'ECDSA',hash:'SHA-256'};
const sig=async (key,msg)=>hex(await crypto.subtle.sign(key.algorithm.name==='ECDSA'?p256Sign:'Ed25519',key,bytes(msg)));
const signed=async(pem,msg,signature)=>{
 if(!/^[a-f0-9]{128}$/.test(signature))return false;
 const der=spki(pem),head=hex(der.subarray(0,12));
 // Ed25519 verification only: older browsers do not need to store an Ed25519 private key.
 if(der.length===44&&head==='302a300506032b6570032100')return ed25519.verify(unhex(signature),bytes(msg),der.subarray(12),{zip215:false});
 try{return await crypto.subtle.verify(p256Sign,await crypto.subtle.importKey('spki',der,p256,false,['verify']),unhex(signature),bytes(msg))}catch{return false}
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const compare=(a,b)=>a[0]===b[0]?a[1]-b[1]:a[0]<b[0]?-1:1;
async function validateFrozen(f){
 const {manifest:m,trust:t}=f;ensure(m.version===VERSION&&m.chain===CHAIN.hash&&m.rule==='ONE_ELIGIBLE_PART_ONE_ENTRY','Paramètres inconnus');
 ensure(m.group===t.group&&m.cycle===t.cycle&&m.rulesHash===t.rulesHash&&Number.isSafeInteger(m.frozenAt)&&m.round===Math.ceil((m.frozenAt+600000-CHAIN.genesis_time*1000)/(CHAIN.period*1000))+1,'Paramètres modifiés');
 ensure(t.organizer.id!==t.controller.id&&t.organizer.publicKey!==t.controller.publicKey,'Rôles non indépendants');
 const members=await Promise.all(t.members.map(async a=>{ensure(/^[a-f0-9]{32}$/.test(a.id)&&Number.isSafeInteger(a.parts)&&a.parts>=0&&a.parts<=10000,'Part invalide');return [a.id,await fingerprint(a.publicKey),a.parts]}));
 ensure(new Set(members.map(a=>a[0])).size===members.length&&new Set(members.map(a=>a[1])).size===members.length&&members.reduce((n,a)=>n+a[2],0)<=10000,'Registre invalide');
 const expected=t.members.flatMap(a=>Array.from({length:a.parts},(_,i)=>[a.id,i+1])).sort(compare);
 ensure(expected.length>=2&&new Set(expected.map(a=>a[0])).size>=2&&same(expected,m.entries),'Liste des parts modifiée');
 const roles=await Promise.all([t.organizer,t.controller].map(async a=>[a.id,await fingerprint(a.publicKey)]));
 ensure(roles.every(a=>members.some(b=>a[0]===b[0]&&a[1]===b[1])),'Clé de rôle modifiée');
 const trustHash=await digest([VERSION,'TRUST',t.group,t.cycle,t.rulesHash,roles[0],roles[1],members.sort(compare)]);
 ensure(trustHash===m.trustHash&&await commitment(m)===f.commitment,'Engagement modifié');return f;
}
async function verifyResult(proof,f){
 await validateFrozen(f);const {manifest:m,approvals,commitment:c}=proof.receipt;
 ensure(await commitment(m)===c&&c===f.commitment,'Le résultat ne correspond pas au gel conservé');
 ensure(approvals.length===2&&approvals[0].role==='organizer'&&approvals[1].role==='controller'&&approvals[0].at<=approvals[1].at,'Approbations invalides');
 for(const a of approvals){const role=f.trust[a.role];ensure(a.actor===role.id&&Number.isSafeInteger(a.at)&&a.at>=m.frozenAt&&a.at<=roundTime(m.round)-120000&&await signed(role.publicKey,[VERSION,'APPROVE',c,a.role,a.actor,a.at],a.signature),'Signature d’approbation invalide')}
 const b=proof.beacon;ensure(b.round===m.round&&/^[a-f0-9]{192}$/.test(b.signature)&&/^[a-f0-9]{192}$/.test(b.previous_signature)&&await hash(unhex(b.signature))===b.randomness,'Balise modifiée');
 await fetchBeacon({options:{disableBeaconVerification:false,noCache:true,chainVerificationParams:{chainHash:CHAIN.hash,publicKey:CHAIN.public_key}},chain:()=>({baseUrl:'https://drand.cloudflare.com/'+CHAIN.hash,info:async()=>CHAIN}),get:async()=>b,latest:async()=>{throw Error('LATEST_FORBIDDEN')}},m.round);
 const hmac=async(key,data)=>{const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,data))};
 const seed=await hmac(unhex(b.randomness),bytes([VERSION,'SEED',c]));const out=m.entries.map(e=>[...e]);let counter=0n;const space=1n<<64n;
 for(let i=out.length-1;i>0;i--){let x;const bound=BigInt(i+1),limit=space-space%bound;do{const prefix=enc.encode(VERSION+':SHUFFLE:'),msg=new Uint8Array(prefix.length+8);msg.set(prefix);new DataView(msg.buffer).setBigUint64(prefix.length,counter++);const result=await hmac(seed,msg);x=new DataView(result.buffer,result.byteOffset,result.byteLength).getBigUint64(0)}while(x>=limit);const j=Number(x%bound);[out[i],out[j]]=[out[j],out[i]]}
 ensure(same(out,proof.order),'Ordre modifié');return true;
}
const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('cotiz-draw-device-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('records');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function read(key){const d=await db();try{return await new Promise((resolve,reject)=>{const r=d.transaction('records').objectStore('records').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{d.close()}}
async function retain(key,value){const d=await db();try{await new Promise((resolve,reject)=>{const tx=d.transaction('records','readwrite'),s=tx.objectStore('records');s.add(value,key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
let token='',actor='',cycles=[],selected=null,state=null,busy=false,epoch=0;
const $=id=>document.getElementById(id),msg=s=>$('message').textContent=s,show=(id,yes)=>$(id).hidden=!yes;
const keyId=()=>actor+':'+selected.cycle_id+':key',receiptId=()=>actor+':'+selected.cycle_id+':freeze';
async function api(path,data={}){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});const x=await r.json();if(!r.ok)throw Error(x.error||'Opération refusée');return x}
const call=(action,payload={})=>api('/api/draw',{action,group:selected.group_id,cycle:selected.cycle_id,payload});
$('official-publish').onclick=()=>void run(async()=>{await call('publish_official');await render()});
async function deviceKey(create=false,recovery=false){
 const storageKey=keyId()+(recovery==='continuity'?':continuity':recovery?':recovery':'');
 let k=await read(storageKey);if(k||!create)return k;
 ensure(crypto.subtle&&isSecureContext,'Ce navigateur ne permet pas les signatures sécurisées');
 const pair=await crypto.subtle.generateKey(p256,false,['sign','verify']);
 const raw=await crypto.subtle.exportKey('spki',pair.publicKey),pem='-----BEGIN PUBLIC KEY-----\n'+base64(raw)+'\n-----END PUBLIC KEY-----\n';
 k={privateKey:pair.privateKey,pem};try{await retain(storageKey,k)}catch{const existing=await read(storageKey);ensure(existing,'Impossible de conserver la clé sur cet appareil');return existing}return k;
}
async function keepFreeze(f){
 await validateFrozen(f);const old=await read(receiptId());
 if(old){ensure(old.frozen.commitment===f.commitment,'ALERTE : le gel a changé');return old}
 const copy={frozen:f,observedAt:Date.now(),origin:'local'};await retain(receiptId(),copy);return copy;
}
async function render(){
 if(!selected)return;const current=epoch,s=await call('status');if(current!==epoch)return;state=s;show('draw-panel',true);
 const labels={WAITING_FOR_FREEZE:'Inscription au tirage',FROZEN_WAITING_APPROVALS:'Liste figée — validation',COMMITTED_WAITING_BEACON:'Tirage en attente de la balise',RESULT_PUBLISHED:'Résultat publié',EXPIRED_NO_REROLL:'Délai expiré — aucun nouveau tirage'};
 $('state').textContent=s.official?'Tirage officiel — ordre publié':labels[s.state]||s.state;
 $('official-status').textContent=s.official?'Ordre officiel enregistré · aucune remise de fonds':'Tirage non officiel — preuve indépendante et revue requises';
 $('official-proof').textContent=s.officialPublication?'Référence : '+s.officialPublication.commitment:'';
 show('official-publish',s.state==='RESULT_PUBLISHED'&&!s.official&&s.role==='controller'&&s.officialReviewConfigured&&!!s.timestamp);$('parts').textContent='Mes parts éligibles : '+s.ownParts;$('registered').textContent='Téléphones inscrits : '+s.counts.registered+' / '+s.counts.members;$('identity').textContent=s.alias?'Mon identifiant de tirage : '+s.alias:'Inscrivez votre téléphone avant le gel.';
 $('timing').textContent=s.frozen?'Tirage prévu : '+new Date(roundTime(s.frozen.manifest.round)).toLocaleString('fr-FR'):'';$('commitment').textContent=s.frozen?'Engagement : '+s.frozen.commitment:'';
 show('join',!s.alias&&!s.frozen);show('freeze',s.role==='organizer'&&!s.frozen);show('approve',s.state==='FROZEN_WAITING_APPROVALS'&&((s.role==='organizer'&&!s.approvals[0])||(s.role==='controller'&&s.approvals[0]&&!s.approvals[1])));
 show('participate',!!s.frozen&&s.ownParts>0&&s.serverTime<roundTime(s.frozen.manifest.round)&&!s.acknowledgements.some(a=>a.actor===s.alias));show('finalize',s.state==='COMMITTED_WAITING_BEACON'&&s.serverTime>=roundTime(s.frozen.manifest.round));
 const myContinuity=s.continuity?.find(x=>x.request.alias===s.alias),continuityLocal=await deviceKey(false,'continuity');
 show('continuity-recover',!!s.frozen&&!!s.alias&&s.approvals.every(Boolean)&&!myContinuity&&!await deviceKey());
 $('continuity-requests').replaceChildren();
 for(const item of s.continuity||[]){const p=document.createElement('p');p.textContent='Reprise de droits '+item.request.alias+' : '+(item.granted?'autorisée':item.votes.length+'/2 témoins');$('continuity-requests').append(p);if(!item.granted&&item.request.alias!==s.alias&&s.ownParts>0&&!item.votes.some(v=>v.witness===s.alias)&&!myContinuity?.granted){const button=document.createElement('button');button.textContent='Attester la nouvelle clé';button.onclick=()=>void run(async()=>{ensure(confirm('Confirmez avoir vérifié indépendamment l’identité de ce membre et son nouveau téléphone.'),'Vérification annulée');const k=await deviceKey();ensure(k,'Clé originale requise');const req=item.request;await call('continuity_vote',{alias:req.alias,signature:await sig(k.privateKey,[VERSION,'CONTINUITY_WITNESS',selected.group_id,selected.cycle_id,s.frozen.commitment,req.alias,req.fingerprint,s.alias])});await render()});$('continuity-requests').append(button)}}
 const recovery=s.recovery?.find(x=>x.request.alias===s.alias),localKey=await deviceKey(),recoveredKey=await deviceKey(false,true);
 show('recover',!!s.frozen&&s.role==='member'&&!!s.alias&&!localKey&&!recovery&&s.serverTime<roundTime(s.frozen.manifest.round));
 $('recoveries').replaceChildren();
 for(const item of s.recovery||[]){const p=document.createElement('p');p.textContent='Reprise appareil '+item.request.alias+' : '+(item.granted?'autorisée':'en attente des deux validations');$('recoveries').append(p);if(['organizer','controller'].includes(s.role)&&!item[s.role]&&s.serverTime<roundTime(s.frozen.manifest.round)){const b=document.createElement('button');b.textContent='Autoriser la reprise ('+s.role+')';b.onclick=()=>void run(async()=>{const key=await deviceKey();ensure(key,'Clé de validation indisponible');const req=item.request;await call('recover_approve',{role:s.role,alias:req.alias,signature:await sig(key.privateKey,[VERSION,'RECOVER_'+s.role.toUpperCase(),selected.group_id,selected.cycle_id,s.frozen.commitment,req.alias,req.fingerprint])});await render()});$('recoveries').append(b)}}
 if(!localKey&&!recoveredKey)show('participate',false);
 if(recovery?.granted)show('participate',s.ownParts>0&&!!recoveredKey&&s.serverTime<roundTime(s.frozen.manifest.round)&&!s.acknowledgements.some(a=>a.actor===s.alias));
 show('roster',!!s.frozen);$('own-entries').replaceChildren();
 if(s.frozen){const retained=await keepFreeze(s.frozen);$('proof-origin').textContent=retained.origin==='imported'?'Preuve importée : antériorité indépendante non prouvée.':'Preuve conservée sur ce téléphone. Téléchargez-en une copie.';ensure(s.frozen.manifest.entries.filter(e=>e[0]===s.alias).length===s.ownParts,'ALERTE : mes parts ne correspondent pas au gel');for(const [alias,part] of s.frozen.manifest.entries.filter(e=>e[0]===s.alias)){const li=document.createElement('li');li.textContent='Part '+part;$('own-entries').append(li)}}
 show('result-panel',s.state==='RESULT_PUBLISHED');$('order').replaceChildren();
 if(s.state==='RESULT_PUBLISHED'){
  const proof=await call('certificate'),saved=await keepFreeze(s.frozen);await verifyResult(proof,saved.frozen);
  $('verification').textContent='Signature de la balise et ordre vérifiés sur ce téléphone.'+(saved.origin!=='imported'&&saved.observedAt<roundTime(proof.receipt.manifest.round)?' Gel conservé sur cet appareil avant le tour selon son horloge.':' Gel obtenu après le tour : antériorité non prouvée.');
  for(const [alias,part] of proof.order){const li=document.createElement('li');li.textContent=(alias===s.alias?'Moi':'Membre '+alias)+' — part '+part;$('order').append(li)}
  show('contest',!s.disputes.some(d=>d.contest.actor===s.alias)&&(!myContinuity?.granted?!!localKey:!!continuityLocal));
 }
 $('disputes').replaceChildren();for(const d of s.disputes){const p=document.createElement('p');p.textContent='Contestation '+d.contest.code+' · '+(d.resolution?d.resolution.decision:'En attente');$('disputes').append(p);if(s.role==='controller'&&s.alias!==d.contest.actor&&!d.resolution){for(const [decision,label] of [['REJECTED','Refuser le recours'],['UPHELD_MANUAL_REVIEW','Accepter pour revue manuelle']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(async()=>{const note=prompt('Motif de la décision');if(!note?.trim())return;const k=await deviceKey(false,myContinuity?.granted?'continuity':false);ensure(k,'Clé de signature indisponible');const at=state.serverTime,contest=d.contest,noteHash=await hash(enc.encode(note)),ch=await digest([contest.actor,contest.code,contest.evidenceHash,contest.at,contest.signature]);await call('resolve',{member:contest.actor,resolution:{actor:s.alias,decision,noteHash,at,signature:await sig(k.privateKey,[VERSION,'RESOLVE',s.frozen.commitment,ch,s.alias,decision,noteHash,at])}});await render()});$('disputes').append(b)}}}
}
async function run(fn){if(busy)return;busy=true;msg('');const controls=[...document.querySelectorAll('button,select,input,textarea')];controls.forEach(x=>x.disabled=true);try{await fn()}catch(e){msg('Opération non validée : '+e.message);if(/ALERTE|modifi|invalide|ne correspond/.test(e.message))show('result-panel',false)}finally{controls.forEach(x=>x.disabled=false);busy=false}}
$('login').onsubmit=e=>{e.preventDefault();void run(async()=>{const x=await api('/api/login',{phone:$('phone').value,password:$('password').value,device_id:crypto.randomUUID()});$('password').value='';token=x.access_token;const list=await api('/api/list');actor=list.actor;cycles=list.cycles;$('cycles').replaceChildren();for(const c of cycles){const o=document.createElement('option');o.value=c.cycle_id;o.textContent=c.group_name+' · '+c.label;$('cycles').append(o)}show('login-panel',false);show('workspace',true);const target=new URLSearchParams(location.hash.slice(1)).get('cycle');selected=(target?cycles.find(c=>c.cycle_id===target):cycles[0])||null;epoch++;if(selected){$('cycles').value=selected.cycle_id;await render()}else if(target){const empty=document.createElement('option');empty.value='';empty.textContent='Sélectionner une réunion';$('cycles').prepend(empty);$('cycles').value='';msg('Tirage indisponible pour ce compte. Choisissez une réunion autorisée.')}else msg('Aucune réunion avec tirage disponible.')})};
$('cycles').onchange=()=>void run(async()=>{selected=cycles.find(x=>x.cycle_id===$('cycles').value);state=null;epoch++;await render()});
$('refresh').onclick=()=>void run(render);
$('join').onclick=()=>void run(async()=>{const k=await deviceKey(true),fp=await fingerprint(k.pem);await call('register_key',{publicKey:k.pem,signature:await sig(k.privateKey,[VERSION,'REGISTER',selected.group_id,selected.cycle_id,actor,fp])});await render();msg('Téléphone inscrit. Vos parts seront vérifiées au gel.')});
$('freeze').onclick=()=>void run(async()=>{await call('freeze');await render()});
$('approve').onclick=()=>void run(async()=>{const k=await deviceKey(),s=state;ensure(k,'Clé du téléphone indisponible');await keepFreeze(s.frozen);const a={role:s.role,actor:s.alias,at:s.serverTime};a.signature=await sig(k.privateKey,[VERSION,'APPROVE',s.frozen.commitment,a.role,a.actor,a.at]);await call('approve',{approval:a});await render()});
$('recover').onclick=()=>void run(async()=>{const s=state,k=await deviceKey(true,true),fp=await fingerprint(k.pem);await call('recover_request',{publicKey:k.pem,signature:await sig(k.privateKey,[VERSION,'RECOVER_REQUEST',selected.group_id,selected.cycle_id,s.frozen.commitment,s.alias,fp])});await render();msg('Demande de reprise enregistrée. Deux validations sont nécessaires.')});
$('continuity-recover').onclick=()=>void run(async()=>{const s=state,k=await deviceKey(true,'continuity'),fp=await fingerprint(k.pem);await call('continuity_request',{publicKey:k.pem,signature:await sig(k.privateKey,[VERSION,'CONTINUITY_REQUEST',selected.group_id,selected.cycle_id,s.frozen.commitment,s.alias,fp,''])});await render();msg('Reprise demandée : deux témoins éligibles distincts requis.')});
$('participate').onclick=()=>void run(async()=>{const s=state,granted=s.recovery?.some(x=>x.request.alias===s.alias&&x.granted),k=await deviceKey(false,!!granted);ensure(k,'Clé du téléphone indisponible');await keepFreeze(s.frozen);const a={actor:s.alias,commitment:s.frozen.commitment,at:s.serverTime};a.signature=await sig(k.privateKey,[VERSION,'PARTICIPATE',a.commitment,a.actor,a.at]);await call('participate',{participation:a});await render();msg('Votre participation est enregistrée.')});
$('finalize').onclick=()=>void run(async()=>{await call('finalize');await render()});
function downloadBlob(data,name,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$('save-freeze').onclick=()=>void run(async()=>{const saved=await read(receiptId());ensure(saved,'Aucune preuve de gel');downloadBlob(JSON.stringify({version:VERSION,frozen:saved.frozen},null,2),'cotiz_draw_gel_'+selected.cycle_id+'.json','application/json')});
$('restore-freeze').onchange=()=>void run(async()=>{const file=$('restore-freeze').files?.[0];if(!file)return;ensure(file.size<=3000000,'Fichier trop volumineux');const value=JSON.parse(await file.text());ensure(value.version===VERSION,'Version de preuve inconnue');await validateFrozen(value.frozen);ensure(state?.frozen&&value.frozen.commitment===state.frozen.commitment&&value.frozen.manifest.cycle===selected.cycle_id.replaceAll('-','')&&value.frozen.manifest.group===selected.group_id.replaceAll('-',''),'ALERTE : preuve de gel différente');const old=await read(receiptId());if(old)ensure(old.frozen.commitment===value.frozen.commitment,'ALERTE : preuve conservée différente');else await retain(receiptId(),{frozen:value.frozen,observedAt:Date.now(),origin:'imported'});$('restore-freeze').value='';msg('Preuve comparée. Aucun horodatage importé n’est considéré comme indépendant.')});
$('download').onclick=()=>void run(async()=>{const saved=await read(receiptId()),docs=await call('export',{retainedCommitment:saved?.frozen.commitment});for(const d of docs){const url=URL.createObjectURL(new Blob([decode(d.data)],{type:d.name.endsWith('.pdf')?'application/pdf':d.name.endsWith('.png')?'image/png':'application/json'}));const a=document.createElement('a');a.href=url;a.download=d.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}});
$('contest').onclick=()=>void run(async()=>{const s=state,k=await deviceKey(false,s.continuity?.some(x=>x.request.alias===s.alias&&x.granted)?'continuity':false);ensure(k&&$('contest-note').value.trim(),'Ajoutez les éléments justificatifs');const a={actor:s.alias,code:$('contest-code').value,evidenceHash:await hash(enc.encode($('contest-note').value)),at:s.serverTime};a.signature=await sig(k.privateKey,[VERSION,'CONTEST',s.frozen.commitment,a.actor,a.code,a.evidenceHash,a.at]);await call('contest',{contest:a});$('contest-note').value='';await render();msg('Contestation enregistrée. Le résultat reste immuable.')});
$('logout').onclick=()=>void run(async()=>{try{await api('/api/logout')}finally{token='';actor='';selected=null;cycles=[];state=null;epoch++;show('workspace',false);show('draw-panel',false);show('login-panel',true)}});
