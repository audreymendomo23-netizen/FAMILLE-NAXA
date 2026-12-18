import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
const out='preuve-qr'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const context=await browser.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true,recordVideo:{dir:out,size:{width:412,height:914}}})
 const page=await context.newPage()
 page.setDefaultTimeout(16000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const button=(region,name)=>region.getByRole('button',{name,exact:true})
 const proof=[]
 try{
  await page.goto('http://127.0.0.1:4173/#demo=table')
  await button(page,'Voir la carte').click()
  await page.getByRole('group',{name:'Expériences de la carte'}).getByRole('button',{name:/Atelier du chef/}).click()
  const meal=page.getByRole('spinbutton',{name:/Assiette à composer/})
  await meal.fill('2')
  const studio=page.getByRole('region',{name:'Composer Assiette à composer'})
  await studio.getByRole('button',{name:/Plantains/}).click()
  await studio.getByRole('button',{name:/Sauce maison/}).click()
  const total=()=>page.locator('.zp-guest-total').innerText()
  const before=await total()
  const region=studio.getByRole('region',{name:'Vue immersive'})
  await button(region,'Explorer en 3D').click()
  const canvas=region.locator('canvas[data-render-ready=true]')
  await canvas.waitFor()
  await canvas.evaluate(c=>c.scrollIntoView({block:'center'}))
  const sample=async label=>{
   await page.waitForTimeout(850)
   const img=await canvas.screenshot({path:out+'/'+label+'.png'})
   const data=await canvas.evaluate(c=>({...c.dataset}))
   assert.equal(await meal.inputValue(),'2')
   assert.equal(await total(),before)
   assert(+data.drawCalls>0)
   proof.push({label,data})
   return img
  }
  const start=await sample('perspective')
  await button(region,'Tourner à droite').click()
  const rotated=await sample('rotation')
  assert(!start.equals(rotated))
  await button(region,'Vue de dessus').click()
  const top=await sample('dessus')
  assert(!top.equals(rotated))
  await button(region,'Vue éclatée').click()
  const spread=await sample('separation')
  assert(!spread.equals(top))
  await button(region,'Réassembler').click()
  await sample('assemblage')
  await button(region,'Zoom +').click()
  await sample('zoom')
  await button(region,'Recentrer').click()
  await sample('recentrage')
  await canvas.evaluate(c=>c.getContext('webgl').getExtension('WEBGL_lose_context').loseContext())
  await region.locator('canvas').waitFor({state:'detached'})
  await region.getByText(/Vue 3D indisponible/).waitFor()
  assert.equal(await total(),before)
  assert.equal(await meal.inputValue(),'2')
  await page.screenshot({path:out+'/repli.png'})
  assert.deepEqual(errors,[])
  await writeFile(out+'/mesures.json',JSON.stringify({renderer:'SwiftShader',mode:'demo',before,proof,errors},null,2))
 }finally{
  await page.screenshot({path:out+'/final.png'})
  await context.close()
 }
}finally{await browser.close()}
