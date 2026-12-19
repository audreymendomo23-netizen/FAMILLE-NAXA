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
 const delivery=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'})
 delivery.on('pageerror',err=>errors.push(err.message))
 const bundle=require('esbuild').buildSync({stdin:{
  resolveDir:process.cwd(),loader:'tsx',contents:`
   import React from 'react'
   import {createRoot} from 'react-dom/client'
   import {DeliveryMobileMoney} from './apps/web/zipple/src/business/DeliveryPublic'
   const root=createRoot(document.getElementById('payment'))
   window.calls=[]
   const call=async(action,b)=>{
     window.calls.push(b.operation)
     if(action!=='guest_delivery_payment'||b.order_id!=='demo')throw Error()
     if(b.operation==='options')return {data:{channels:['orange_money','mtn_momo']}}
     if(b.operation==='intent')return {data:{channel:b.channel,id:'intent',amount_xaf:1500,merchant_code:'TEST'}}
     if(b.operation==='declare'&&b.consent&&b.intent_id==='intent')return {data:{status:'waiting_for_merchant_sms'}}
     if(b.operation==='status')return {data:{status:'financially_confirmed_waiting_pos'}}
     throw Error()
   }
   window.showPayment=status=>root.render(<DeliveryMobileMoney request={{id:'demo',payment_status:status}} en={false} call={call}/>)
   window.showPayment('unpaid')
  `},bundle:true,platform:'browser',write:false,loader:{'.css':'empty'},define:{'import.meta.env':'{}'}})
 await delivery.setContent('<meta charset="utf-8"><main data-view="delivery-guest"><p>ZIPPLE · Essai de livraison</p><div id="payment"></div></main>')
 await delivery.addStyleTag({path:'apps/web/zipple/src/business/delivery-payment.css'})
 await delivery.addScriptTag({content:bundle.outputFiles[0].text})
 delivery.setDefaultTimeout(8000)
 const snap=async name=>{
   assert(await delivery.evaluate(()=>document.body.scrollWidth<=innerWidth))
   await delivery.screenshot({path:'zipple-browser-proof/'+name+'.png',fullPage:true})
 }
 await delivery.getByText('Orange Money',{exact:true}).waitFor()
 await snap('paiement-choix')
 await delivery.getByText('MTN MoMo',{exact:true}).click()
 await delivery.locator('textarea').fill('Message de test uniquement')
 const send=delivery.getByText('Transmettre la preuve')
 assert(await send.isDisabled())
 const checkbox=delivery.getByRole('checkbox')
 await checkbox.check()
 await delivery.locator('textarea').fill('Message corrigé de test uniquement')
 assert(await send.isDisabled())
 await checkbox.check()
 await snap('paiement-consentement')
 await send.click()
 await delivery.locator('[role=status]').filter({hasText:'Déclaration reçue'}).waitFor()
 assert.equal(await delivery.locator('textarea').count(),0)
 await snap('paiement-attente')
 await delivery.getByText('Vérifier le rapprochement').click()
 await delivery.locator('[role=status]').filter({hasText:'Deux preuves'}).waitFor()
 assert.equal(await delivery.getByText('Paiement Mobile Money confirmé').count(),0)
 await snap('paiement-caisse')
 assert.deepEqual(await delivery.evaluate(()=>window.calls),['options','intent','declare','status'])
 await delivery.evaluate(()=>window.showPayment('mobile_money_confirmed'))
 await delivery.getByText('Paiement Mobile Money confirmé').waitFor()
 await snap('paiement-confirme')
 await delivery.close()
 console.log(ids.length,'studies',errors)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
