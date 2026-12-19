const {chromium}=require(process.env.RUNNER_TEMP+'/zipple-ci-tools/node_modules/playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch()
 try {
 const p=await browser.newPage({viewport:{width:320,height:820},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('file://'+__dirname+'/index.html')
 await p.evaluate(()=>document.fonts.ready)
 fs.mkdirSync('zipple-browser-proof/design',{recursive:true})
 const ids=await p.evaluate(()=>rows.map(x=>x.id))
 assert.equal(new Set(ids).size,ids.length)
 for (const width of [320,390]){
 await p.setViewportSize({width,height:820})
 for(const id of ids){
 const overflow=await p.evaluate(id=>{
 sel.selectedIndex=rows.findIndex(r=>r.id===id)
 const bad=[]
 for(let j=5;j>=0;j--){
 st.selectedIndex=j;show()
 if(art.scrollWidth>art.clientWidth+1)bad.push(j)
 }
 return bad
 },id)
 if(overflow.length)errors.push([id,width,overflow])
 if(width===390){
 await p.evaluate(()=>Promise.all([...art.querySelectorAll('img')].map(i=>i.decode())))
 await p.locator('article').screenshot({path:'zipple-browser-proof/design/'+id+'.png'})
 }
 }
 }
 await p.goto('file://'+__dirname+'/service.html')
 for(let i=0;i<9;i++){
   await p.evaluate(i=>render(i),i)
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
   await p.locator('article').screenshot({path:'zipple-browser-proof/design/service-'+i+'.png'})
 }
 const views=['navigation','navigation-nuit','recherche','recherche-vide','operations','operations-vide','postes-restaurant','postes-snack','postes-bar','postes-attente']
 for(const width of [320,360,412]){
   await p.setViewportSize({width,height:800})
   for(const view of views){
     await p.goto('file://'+__dirname+'/navigation.html?view='+view+'#'+view)
     await p.evaluate(()=>document.fonts.ready)
     const state=await p.evaluate(()=>({overflow:document.body.scrollWidth>innerWidth,text:document.querySelector('main').innerText}))
     assert(!state.overflow && state.text.length>20,view+' '+width)
     if(view.startsWith('postes-')){
       assert.equal(state.text.includes('Bar'),view==='postes-bar')
       assert.equal(state.text.includes('Comptoir'),view==='postes-snack')
     }
     if(width===360)await p.screenshot({path:'zipple-browser-proof/design/'+view+'.png',fullPage:true})
   }
 }
 console.log(views.length,'professional studies at three widths')
 console.log(ids.length,'studies',errors)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
