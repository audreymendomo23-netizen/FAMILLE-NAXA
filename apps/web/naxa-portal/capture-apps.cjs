// Read-only capture of public pages or isolated, version-pinned local app previews.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE),sharp=require('sharp');
const {readFileSync,writeFileSync,mkdirSync,existsSync,rmSync}=require('node:fs');
const {resolve,join,extname}=require('node:path');
const {createHash}=require('node:crypto');
const {createServer}=require('node:http');
const {spawnSync}=require('node:child_process');
const root=resolve(__dirname,'../../..'),output=resolve(process.env.CAPTURE_OUTPUT||'capture-proof');
const registry=JSON.parse(readFileSync(join(__dirname,'capture-sources.json'),'utf8'));
const budget=240000,viewport={width:1920,height:1080};
mkdirSync(output,{recursive:true});mkdirSync(join(output,'interface-captures'),{recursive:true});mkdirSync(join(output,'native-originals'),{recursive:true});
const fail=(message)=>{throw Error(message)};
function localServer(dir){return new Promise((resolveServer,reject)=>{const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.avif':'image/avif'};const server=createServer((req,res)=>{try{let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=resolve(dir,'.'+pathname);if(!file.startsWith(resolve(dir)+'/')&&file!==resolve(dir))throw Error('path');if(pathname.endsWith('/')||!existsSync(file))file=join(dir,'index.html');const body=readFileSync(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body);}catch{res.writeHead(404);res.end();}});server.on('error',reject);server.listen(0,'127.0.0.1',()=>resolveServer({server,url:'http://127.0.0.1:'+server.address().port}));});}
const report=[],images={};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const s of registry.sources){let context,server;try{
  let url=s.url,revision=s.revision||null;
  if(s.root){const checkout=resolve(root,s.root);const app=join(checkout,'apps','web',s.app);const manifest=JSON.parse(readFileSync(join(app,'package.json'),'utf8'));
   if(!existsSync(join(app,'dist','index.html')))fail('Local build not available; see capture workflow build logs');
   if(!revision){const git=spawnSync('git',['rev-parse','HEAD'],{cwd:checkout,encoding:'utf8'});if(git.status!==0)fail('Missing exact source revision');revision=git.stdout.trim();}
   const local=await localServer(join(app,'dist'));server=local.server;url=local.url+s.path;}
  const origin=new URL(url).origin;
  context=await browser.newContext({viewport,deviceScaleFactor:1,locale:'fr-FR',reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();
  await page.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(!['GET','HEAD'].includes(r.method())||u.origin!==origin)return route.abort();return route.continue();});
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  if(!response||!response.ok()||new URL(page.url()).origin!==origin)fail('Unverified response or external redirect');
  if(s.click){const button=page.getByRole('button',{name:new RegExp(s.click,'i')});await button.click({timeout:10000});}
  await page.waitForTimeout(3000);await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(350);
  const body=(await page.locator('body').innerText()).trim();const normalized=body.normalize('NFKC').toLowerCase();
  if(body.length<100||/socle web responsive|access denied|just a moment|application error|internal server error/i.test(body))fail('Blank, blocked or placeholder surface');
  for(const expected of s.required)if(!normalized.includes(expected.normalize('NFKC').toLowerCase()))fail('Expected public interface marker missing');
  // No account login, no credentials, no submissions or personal-data screenshots.
  if(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(body)||/(?:\+237[\s.()-]*|\b)(?:[236]\d{2})[\s.-]*\d{2,3}[\s.-]*\d{2,3}[\s.-]*\d{2}\b/.test(body))fail('Potential contact information; requires manual review');
  if(await page.locator('input').evaluateAll(nodes=>nodes.some(n=>['email','password','tel','text'].includes(n.type)&&n.value.trim()!=='')))fail('Populated identity field; requires manual review');
  await page.evaluate(()=>document.fonts.ready);
  const png=await page.screenshot({animations:'disabled',fullPage:false,timeout:15000});
  const native=await sharp(png).metadata();if(native.width!==viewport.width||native.height!==viewport.height||native.format!=='png')fail('Not a native Full HD screenshot');const originalSha256=createHash('sha256').update(png).digest('hex');writeFileSync(join(output,'native-originals',s.slug+'.png'),png);
  const stats=await sharp(png).stats();if(stats.channels.slice(0,3).every(x=>x.stdev<5))fail('Blank image');
  let image,quality;for(const q of [90,86,82,78,74,70,66]){const x=await sharp(png).webp({quality:q,effort:6,smartSubsample:true}).toBuffer();if(x.length<=budget){image=x;quality=q;break;}}
  if(!image)fail('Full HD screenshot exceeds 240000-byte budget at minimum quality 66; original retained for review');const encoded=await sharp(image).metadata();if(encoded.width!==native.width||encoded.height!==native.height)fail('Image resized');
  const filename=s.slug+'.webp';writeFileSync(join(output,'interface-captures',filename),image);
  const sha256=createHash('sha256').update(image).digest('hex');
  images[s.slug]={file:'media/interface-captures/'+filename,kind:s.kind,source:s.url||('apps/web/'+s.app+s.path),revision,sha256,originalSha256,originalBytes:png.length,captureResolution:'native',quality,bytes:image.length,width:viewport.width,height:viewport.height};
  report.push({slug:s.slug,status:'candidate',kind:s.kind,bytes:image.length,width:viewport.width,height:viewport.height,quality,source:images[s.slug].source,revision});
 }catch(e){report.push({slug:s.slug,status:'blocked',reason:String(e.message).slice(0,220)});}finally{await context?.close();if(server)await new Promise(r=>server.close(r));}}
 for(const m of registry.missing)report.push({...m,status:'missing'});
 writeFileSync(join(output,'interface-captures','manifest.json'),JSON.stringify({schema:1,images},null,2)+'\n');
 writeFileSync(join(output,'report.json'),JSON.stringify({schema:1,coverage:Object.keys(images).length,total:13,report},null,2)+'\n');
 console.log('Captured candidate interfaces:',Object.keys(images).length+'/13');console.log(JSON.stringify(report,null,2));
 if(!Object.keys(images).length)process.exitCode=1;
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
