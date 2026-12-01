const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');const code=ts.transpileModule(read('apps/web/cotiz/src/offline.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
// Real WebCrypto; isolated in-memory IndexedDB test double (not a browser integration).
function fixture(){const stores={events:new Map(),keys:new Map()};const db={close(){},transaction(name){const tx={error:null,objectStore(){let m=stores[name];let pending=0;const req=(fn)=>{const r={};pending++;queueMicrotask(()=>{try{r.result=fn();r.onsuccess?.();if(--pending===0)tx.oncomplete?.()}catch(e){tx.error=e;tx.onabort?.()}});return r};return {get:k=>req(()=>m.get(k)),getAll:()=>req(()=>[...m.values()].map(v=>({...v}))),add:(v,k=v.id)=>req(()=>{if(m.has(k))throw Error('duplicate');m.set(k,v);return k}),put:(v,k=v.id)=>req(()=>{m.set(k,v);return k}),delete:k=>req(()=>m.delete(k))}}};return tx}};const indexedDB={open(){const r={result:db};queueMicrotask(()=>r.onsuccess());return r}};const exports={};vm.runInNewContext(code,{exports,indexedDB,crypto,TextEncoder,TextDecoder,Uint8Array,Error,Map,Promise,JSON,Date,Number,Array});return {m:exports,stores}}
const cases=[];const add=(id,fn)=>cases.push({id,fn});const draft={name:'Synthetic'};const edit={group_id:'g',version:1,dossier:{name:'Edited'}};const ack=async()=>({state:'acknowledged'});
add('O01',async()=>{const {m,stores}=fixture();let id=await m.saveDraft('m','d','new','group_draft',draft);assert.equal((await m.listDrafts('m','d'))[0].id,id);assert.equal((await m.listDrafts('other','d')).length,0);assert.equal((await m.listDrafts('m','other')).length,0);assert(!Buffer.from(stores.events.get(id).cipher).includes(Buffer.from('Synthetic')))});
for(const [i,group,act,p] of [[2,'g','group_draft',draft],[3,'new','group_draft',{group_id:'g'}],[4,'g','group_edit',{...edit,group_id:'other'}],[5,'g','group_edit',{...edit,version:0}],[6,'g','group_edit',{...edit,version:'1'}],[7,'g','group_edit',{...edit,dossier:[]}],[8,'g','group_submit',edit]])add('O'+String(i).padStart(2,'0'),async()=>{const {m}=fixture();await assert.rejects(m.saveDraft('m','d',group,act,p),/scope/)});
add('O09',async()=>{const {m}=fixture();const id=await m.saveDraft('m','d','g','group_edit',edit);await m.syncDrafts('m','d',async()=>{throw Error('network')});assert.equal((await m.listDrafts('m','d'))[0].id,id);let seen;assert.equal(await m.syncDrafts('m','d',async(a,p,r)=>{seen=r;assert.equal(p.version,1);return ack()}),1);assert.equal(seen,id);assert.equal((await m.listDrafts('m','d')).length,0)});
add('O10',async()=>{const {m}=fixture();const id=await m.saveDraft('m','d','g','group_edit',edit);await m.saveDraft('m','d','g','group_edit',edit);await m.syncDrafts('m','d',async()=>{throw Error('conflict')});assert.equal((await m.listDrafts('m','d'))[0].state,'conflict');let calls=0;await m.syncDrafts('m','d',async()=>{calls++;return ack()});assert.equal(calls,0);await m.discardDraft('m','d',id);assert.equal(await m.syncDrafts('m','d',ack),1)});
add('O11',async()=>{const {m,stores}=fixture();const id=await m.saveDraft('m','d','g','group_edit',edit);stores.events.get(id).action='group_draft';let calls=0;await m.syncDrafts('m','d',async()=>{calls++;return ack()});assert.equal(calls,0);assert.equal((await m.listDrafts('m','d'))[0].state,'conflict')});
add('O12',async()=>{const {m}=fixture();await m.saveDraft('m','d','new','group_draft',draft);let active=true,calls=0;const n=await m.syncDrafts('m','d',async()=>{calls++;active=false;return ack()},()=>active);assert.equal(calls,1);assert.equal(n,0);assert.equal((await m.listDrafts('m','d')).length,1)});
add('O13',async()=>{const {m}=fixture();const id=await m.saveDraft('m','d','new','group_draft',draft);await assert.rejects(m.discardDraft('other','d',id),/Périmètre/);assert.equal((await m.listDrafts('m','d')).length,1)});
add('O14',async()=>{const {m}=fixture();await m.saveDraft('m','d','new','group_draft',draft);let calls=0;const send=async()=>{calls++;await new Promise(r=>setTimeout(r,5));return ack()};await Promise.all([m.syncDrafts('m','d',send),m.syncDrafts('m','d',send)]);assert.equal(calls,1)});
add('O15',async()=>{const {m,stores}=fixture();const id=await m.saveDraft('m','d','new','group_draft',draft);delete stores.events.get(id).format;let calls=0;await m.syncDrafts('m','d',async()=>{calls++;return ack()});assert.equal(calls,0);assert.equal((await m.listDrafts('m','d'))[0].state,'conflict')});
add('O16',async()=>{const {m}=fixture();await m.saveDraft('m','d','new','group_draft',draft);assert.equal(await m.syncDrafts('m','d',async()=>null),0);assert.equal((await m.listDrafts('m','d')).length,1)});
for (const [id, outcome] of [['O17', 'conflict'], ['O18', 'acknowledged']]) add(id, async () => {
  const { m } = fixture();
  const draftId = await m.saveDraft('m', 'd', 'g', 'group_edit', edit);
  const started = Promise.withResolvers();
  const response = Promise.withResolvers();
  const replay = m.syncDrafts('m', 'd', async (action, payload, sentId) => {
    started.resolve({ action, payload, sentId });
    await response.promise;
    if (outcome === 'conflict') throw Error('conflict');
    return ack();
  });
  const sent = await Promise.race([started.promise, replay.then(() => assert.fail('replay ended before sending'))]);
  try {
    assert.equal(sent.sentId, draftId);
    assert.equal(sent.action, 'group_edit');
    assert.equal(sent.payload.version, 1);
    await m.discardDraft('m', 'd', draftId);
    assert.equal((await m.listDrafts('m', 'd')).length, 0);
  } finally {
    response.resolve();
  }
  assert.equal(await replay, outcome === 'conflict' ? 0 : 1);
  assert.equal((await m.listDrafts('m', 'd')).length, 0);
});
// Service worker VM: actual source, synthetic request/response and cache; no Chromium claim.
function swFixture(){const handlers={},buckets=new Map(),net=[];const origin='https://cotiz.example.invalid';const key=x=>typeof x==='string'?x:new URL(x.url).pathname;const cache={async match(r){return buckets.get(key(r))},async put(r,v){buckets.set(key(r),v)}};const fetch=async(req)=>{net.push(req);return new Response('fixture',{headers:{'Cache-Control':req.url.includes('private')?'private':'public'}})};vm.runInNewContext(read('apps/web/cotiz/public/sw.js'),{self:{location:{origin},addEventListener:(n,f)=>handlers[n]=f},caches:{open:async()=>cache,keys:async()=>[],delete:async()=>true},fetch,URL,Request,Response});return{origin,handlers,buckets,net,async event(url,opts={}){let result;const r=new Request(origin+url,opts);handlers.fetch({request:r,respondWith:p=>result=p});return result?await result:undefined}}}
add('S01',async()=>{let f=swFixture();assert(await f.event('/assets/main-abcdefgh.js'));assert(f.buckets.has('/assets/main-abcdefgh.js'));assert.equal(f.net[0].credentials,'omit')});
add('S02',async()=>{let f=swFixture();await f.event('/assets/private-abcdefgh.js');assert(!f.buckets.has('/assets/private-abcdefgh.js'))});
for(const [id,url,opts] of [['S03','/assets/main-abcdefgh.js?account=a',{}],['S04','/assets/main-abcdefgh.js',{headers:{Authorization:'Bearer synthetic'}}],['S05','/api/profile',{}],['S06','/assets/probe.txt',{}],['S07','/assets/main-abcdefgh.js',{method:'POST'}]])add(id,async()=>{let f=swFixture();assert.equal(await f.event(url,opts),undefined);assert.equal(f.buckets.size,0)});
(async()=>{let r=await Promise.all(cases.map(async({id,fn})=>{try{await fn();return{id,status:'PASS'}}catch(e){return{id,status:'FAIL',error:String(e)}}}));fs.writeFileSync(path.join(__dirname,'offline-security-results.json'),JSON.stringify(r,null,2));console.log(JSON.stringify({total:r.length,passed:r.filter(x=>x.status==='PASS').length,failed:r.filter(x=>x.status==='FAIL')},null,2));if(r.some(x=>x.status==='FAIL'))process.exitCode=1})();
