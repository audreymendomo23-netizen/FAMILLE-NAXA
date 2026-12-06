// Decode actual DOM images, including deferred and hidden slots, without changing the asset.
async function decodeImage(img){
 const wanted=img.getAttribute('data-original-src')||img.getAttribute('data-gallery-src')||img.getAttribute('src');
 if(!wanted)throw Error('Missing original source');
 const ready=new Promise((resolve,reject)=>{
  let timer;
  const cleanup=()=>{clearTimeout(timer);img.removeEventListener('load',ok);img.removeEventListener('error',bad);};
  const ok=()=>{if(img.naturalWidth>0){cleanup();resolve();}};
  const bad=()=>{cleanup();reject(Error('Image load error: '+wanted));};
  img.addEventListener('load',ok);img.addEventListener('error',bad);
  timer=setTimeout(()=>{cleanup();reject(Error('Image load timeout: '+wanted));},25000);
  img.loading='eager';
  if(!img.getAttribute('src'))img.setAttribute('src',wanted);
  if(img.complete&&img.naturalWidth>0)ok();
 });
 await ready;
 // Allow pending lazy/eager state transition to commit before decoding.
 await new Promise(resolve=>requestAnimationFrame(resolve));
 const transient=[];
 // Chromium may reject decode while a hidden carousel slide is being re-evaluated.
 // Retry only EncodingError, bounded and recorded. Never accept a failed decode.
 for(let attempt=0;;attempt++){
  try{await img.decode();break;}
  catch(error){
   if(error.name!=='EncodingError'||attempt>=2)throw Error('Image decode failed: '+wanted+' after '+(attempt+1)+' attempts: '+error.message);
   transient.push(error.message);
   await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)));
  }
 }
 if(!img.naturalWidth||new URL(img.currentSrc).href!==new URL(wanted,location.href).href||new URL(img.currentSrc).origin!==location.origin)throw Error('Invalid decoded image: '+wanted);
 return {src:wanted,w:img.naturalWidth,h:img.naturalHeight,transient};
}
async function inspectMedia(page,selector='main img[src],main img[data-original-src],main img[data-gallery-src]'){
 const broken=[],decoded=[];
 for(const img of await page.locator(selector).all()){
  const src=await img.getAttribute('data-original-src')||await img.getAttribute('data-gallery-src')||await img.getAttribute('src');
  try{const result=await img.evaluate(decodeImage);decoded.push(result);if(result.transient.length)console.warn('Recovered decode after retry:',src,JSON.stringify(result.transient));}catch(e){broken.push({src,error:e.message});}
 }
 return {broken,decoded};
}
module.exports={decodeImage,inspectMedia};
