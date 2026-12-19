// A bounded local WebGL stage: generic geometry, actual venue photos as flat textures.
// No inferred food models, no external URLs, no render loop or order mutations.
import {illustrativeModel,makeModel,modelIsFood,type ModelKey} from "./DiningModels";
import {loadApprovedScans,loadDiningScan,scanSourceFor} from "./DiningScanMesh";
export type SceneCard={id:string;name:string;photo:string|null;cutout?:string|null;referencePath?:string|null;model?:ModelKey|null};
type V=[number,number,number];type C=[number,number,number];
const shaderVS=`attribute vec3 aPosition;attribute vec2 aUV;attribute vec3 aNormal;uniform vec2 uTarget;uniform float uPitch;uniform float uSpread;uniform float uAngle;uniform float uZoom;uniform float uAspect;uniform float uLift;varying vec2 vUV;varying vec3 vNormal;varying vec3 vWorld;void main(){float c=cos(uAngle),s=sin(uAngle);vec2 delta=aPosition.xz-uTarget;vec3 p=vec3(c*delta.x+s*delta.y,aPosition.y+uLift,-s*delta.x+c*delta.y);vNormal=vec3(c*aNormal.x+s*aNormal.z,aNormal.y,-s*aNormal.x+c*aNormal.z);vWorld=aPosition;
p.xz+=vec2(uSpread,0.);
float y=cos(uPitch)*p.y-sin(uPitch)*p.z;
float z=sin(uPitch)*p.y+cos(uPitch)*p.z;float d=6.4-z;gl_Position=vec4(p.x*3.0*uZoom/uAspect,(y-.55*cos(uPitch)/.88)*3.0*uZoom,d*.75-1.0,d);vUV=aUV;}`;
const shaderFS=`precision mediump float;uniform sampler2D uTex;uniform vec3 uColor;uniform float uPhoto;uniform float uGloss;uniform float uGrain;varying vec2 vUV;varying vec3 vNormal;varying vec3 vWorld;float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}void main(){vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-.55,.95,.65));float diffuse=abs(dot(n,l));float rim=pow(max(0.,1.-abs(n.z)),3.);float highlight=pow(max(0.,abs(dot(n,normalize(l+vec3(0.,.35,1.))))),22.)*uGloss;float noise=(hash(floor(vWorld*92.))-.5)*uGrain;vec3 base=max(vec3(.01),uColor+noise);float fill=.24*max(0.,dot(n,normalize(vec3(.8,.45,-.3))));float bounce=.12*max(0.,n.y);vec3 lit=base*(.32+.63*diffuse+fill+bounce)+vec3(1.,.91,.72)*highlight*.55+vec3(.68,.82,1.)*rim*.075;lit=pow(max(lit,vec3(0.)),vec3(.85));vec4 tex=texture2D(uTex,vUV);if(uPhoto>.5&&tex.a<.12)discard;vec3 scanLight=tex.rgb*clamp(.76+.30*diffuse+.10*fill+.07*bounce,.78,1.12)+vec3(.99,.96,.87)*highlight*.045;vec3 finalColor=uPhoto>1.5?scanLight:uPhoto>.5?tex.rgb:lit;gl_FragColor=vec4(finalColor,uPhoto>.5?tex.a:1.);}`;
export function sceneSlots(count:number,mode:string):V[]{
 const n=Math.min(6,Math.max(0,count));
 if(mode==="table"||mode==="snack"||mode==="grill"){
   const cols=Math.min(n,3)
   return Array.from({length:n},(_,i)=>{
     const row=Math.floor(i/cols),width=Math.min(cols,n-row*cols)
     return [(i%cols-(width-1)/2)*1.12,mode==="grill"?.49:.39,n<=3?0:(row-.5)*1.04] as V
   })
 }
 return Array.from({length:n},(_,i)=>mode==="salad"?(i===0?[0,.49,0] as V:[Math.cos((i-1)*2*Math.PI/Math.max(1,n-1))*.76,.49,Math.sin((i-1)*2*Math.PI/Math.max(1,n-1))*.65] as V):mode==="chef"?(i===0?[0,.49,0] as V:[Math.cos((i-1)*2*Math.PI/Math.max(1,n-1))*1.02,.49,Math.sin((i-1)*2*Math.PI/Math.max(1,n-1))*.79] as V):[(i%3-(Math.min(3,n-3*Math.floor(i/3))-1)/2)*1.12,.45+Math.floor(i/3)*1.05,-.45] as V);
}
// Preserve actual image proportions within each display slot; never stretch a photographed dish.
export function fitScenePhoto(width:number,height:number,maxWidth:number,maxHeight:number):[number,number]{
 if(![width,height,maxWidth,maxHeight].every(x=>Number.isFinite(x)&&x>0))return [0,0];
 const scale=Math.min(maxWidth/width,maxHeight/height);return [width*scale,height*scale]
}
export function localReferenceTexture(path:string){return /^\/assets\/dining-reference\/[a-z0-9-]+-[a-f0-9]{16}\.webp$/.test(path)}
export const SCENE_GPU_GEOMETRY_BUDGET=16*1024*1024;
export const SCENE_GPU_TEXTURE_EDGE=768;
export function sceneRasterSize(width:number):[number,number]{const w=Math.min(720,Math.max(240,Number.isFinite(width)&&width>0?Math.round(width):480));return [w,Math.round(w*.66)]}
// Neutral, mode-specific studio palettes: color the environment, not the food photograph.
export function scenePalette(mode:string):{background:C;table:C}{
 if(mode==="table")return {background:[.07,.13,.23],table:[.23,.32,.41]};
 if(mode==="salad")return {background:[.105,.16,.12],table:[.30,.33,.23]};
 if(mode==="chef")return {background:[.10,.13,.18],table:[.28,.22,.17]};
 if(mode==="grill")return {background:[.12,.10,.09],table:[.26,.19,.14]};
 if(mode==="snack")return {background:[.14,.12,.10],table:[.35,.24,.15]};
 if(mode==="cold"||mode==="juice")return {background:[.085,.14,.20],table:[.22,.28,.33]};
 return {background:[.10,.11,.16],table:[.24,.17,.12]}
}
// A venue image is authoritative. A library photo belongs in the photo view
// when an exact label has a volumetric illustration in the 3D view.
export function sceneIllustration(c:SceneCard){
 return c.photo||c.cutout?null:c.model??illustrativeModel(c.name)
}
export function createDiningScene(canvas:HTMLCanvasElement,mode:string,cards:SceneCard[],onLost:()=>void,onScans?:(assets:string[])=>void){
 const gl=canvas.getContext("webgl",{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false,powerPreference:"low-power"});
 if(!gl)throw Error("WEBGL_UNAVAILABLE");
 let targetX=0,targetZ=0,closeUp=0,focusFrame=0;
 let pitch=.495,spread=0;let disposed=false,angle=0,zoom=1,lift=0,frame=0,renderFrame=0;const scanAbort=new AbortController(),scanUrls=new Set<string>();canvas.dataset.scanCount="0";const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 const shaders:WebGLShader[]=[],textures:WebGLTexture[]=[],buffers:WebGLBuffer[]=[],images:HTMLImageElement[]=[];let program:WebGLProgram|null=null;
 const destroy=()=>{if(disposed)return;disposed=true;scanAbort.abort();for(const url of scanUrls)URL.revokeObjectURL(url);scanUrls.clear();cancelAnimationFrame(frame);cancelAnimationFrame(focusFrame);cancelAnimationFrame(renderFrame);resizeObserver?.disconnect();canvas.removeEventListener("webglcontextlost",lost);for(const img of images){img.onload=null;img.onerror=null}for(const t of textures)gl.deleteTexture(t);for(const b of buffers)gl.deleteBuffer(b);for(const s of shaders)gl.deleteShader(s);if(program)gl.deleteProgram(program);};
 let resizeObserver:ResizeObserver|undefined;
 const lost=(event:Event)=>{event.preventDefault();destroy();onLost()};
 canvas.addEventListener("webglcontextlost",lost);
 try{
 function compile(type:number,source:string){const sh=gl.createShader(type);if(!sh)throw Error("SHADER");shaders.push(sh);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error("SHADER");return sh;}
 program=gl.createProgram();if(!program)throw Error("PROGRAM");gl.attachShader(program,compile(gl.VERTEX_SHADER,shaderVS));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,shaderFS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("PROGRAM");gl.useProgram(program);
 const position=gl.getAttribLocation(program,"aPosition"),uv=gl.getAttribLocation(program,"aUV"),normal=gl.getAttribLocation(program,"aNormal");
 const uTarget=gl.getUniformLocation(program,"uTarget");
 const uPitch=gl.getUniformLocation(program,"uPitch"),uSpread=gl.getUniformLocation(program,"uSpread");
 const uAngle=gl.getUniformLocation(program,"uAngle"),uZoom=gl.getUniformLocation(program,"uZoom"),uAspect=gl.getUniformLocation(program,"uAspect"),uColor=gl.getUniformLocation(program,"uColor"),uPhoto=gl.getUniformLocation(program,"uPhoto"),uTex=gl.getUniformLocation(program,"uTex"),uGloss=gl.getUniformLocation(program,"uGloss"),uGrain=gl.getUniformLocation(program,"uGrain"),uLift=gl.getUniformLocation(program,"uLift");
 const buffer=gl.createBuffer();if(!buffer)throw Error("BUFFER");buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(position);gl.enableVertexAttribArray(uv);gl.enableVertexAttribArray(normal);
 gl.vertexAttribPointer(position,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,32,20);gl.uniform1i(uTex,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 const blank=gl.createTexture();if(!blank)throw Error("TEXTURE");textures.push(blank);gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 const photos=new Map<string,{texture:WebGLTexture;width:number;height:number}>();
 const meshCache=new Map<number[],{buffer:WebGLBuffer;count:number}>();let cachedBytes=0,uploads=0,drawCalls=0,frameCount=0;const quadCache=new Map<string,number[]>();type StageDraw={vertices:number[];color:C;gloss:number;grain:number};const stage:StageDraw[]=[];const materials=new Map<string,StageDraw>();let recording=false;const scans=new Map<string,{vertices:number[];texture:WebGLTexture;asset:string}>();
 function bindGeometry(b:WebGLBuffer){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(position,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,32,12);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,32,20)}
 function draw(vertices:number[],color:C,texture?:WebGLTexture,gloss=.1,grain=.03,scan=false){
  if(recording){
   // Only the opaque static set shares transforms. Products keep their own poses.
   const key=[...color,gloss,grain].join("|");
   let group=materials.get(key);
   if(!group){
    group={vertices:[],color,gloss,grain};
    materials.set(key,group);
    stage.push(group);
   }
   for(const v of vertices)group.vertices.push(v);
   return
  }
  let cached=meshCache.get(vertices);if(!cached){const data=new Float32Array(vertices.length/5*8);let cursor=0;
   for(let i=0;i<vertices.length;i+=15){const ax=vertices[i+5]-vertices[i],ay=vertices[i+6]-vertices[i+1],az=vertices[i+7]-vertices[i+2],bx=vertices[i+10]-vertices[i],by=vertices[i+11]-vertices[i+1],bz=vertices[i+12]-vertices[i+2];const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,len=Math.hypot(nx,ny,nz)||1;
    for(let j=0;j<3;j++){for(let k=0;k<5;k++)data[cursor++]=vertices[i+j*5+k];data[cursor++]=nx/len;data[cursor++]=ny/len;data[cursor++]=nz/len}}
   let target:WebGLBuffer|null=null;
   if(meshCache.size<512&&cachedBytes+data.byteLength<=SCENE_GPU_GEOMETRY_BUDGET)target=gl.createBuffer();
   if(target){bindGeometry(target);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);if(gl.getError()===gl.NO_ERROR){buffers.push(target);cachedBytes+=data.byteLength;cached={buffer:target,count:data.length/8};meshCache.set(vertices,cached)}else gl.deleteBuffer(target)}
   if(!cached){bindGeometry(buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);cached={buffer,count:data.length/8}}
   uploads++;
  }
  bindGeometry(cached.buffer);gl.bindTexture(gl.TEXTURE_2D,texture??blank);gl.uniform3fv(uColor,color);gl.uniform1f(uPhoto,texture?(scan?2:1):0);gl.uniform1f(uGloss,gloss);gl.uniform1f(uGrain,grain);gl.drawArrays(gl.TRIANGLES,0,cached.count);drawCalls++;
 }
 function quad(a:V,b:V,c:V,d:V,col:C,texture?:WebGLTexture){const key=[...a,...b,...c,...d].join(",");let vertices=quadCache.get(key);if(!vertices){vertices=[...a,0,0,...b,1,0,...c,1,1,...a,0,0,...c,1,1,...d,0,1];if(quadCache.size<256)quadCache.set(key,vertices)}draw(vertices,col,texture)}

 function box(x:number,y:number,z:number,w:number,h:number,depth:number,col:C){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=z-depth/2,f=z+depth/2;const shade=(s:number)=>col.map(v=>v*s) as C;
  quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],col);quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],shade(.72));quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],shade(.78));quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],shade(.84));quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],shade(1));quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],shade(.64));
 }
 function disc(radius:number,y:number,col:C){const data:number[]=[];for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;data.push(0,y,0,0,0,Math.cos(a)*radius,y,Math.sin(a)*radius,0,0,Math.cos(b)*radius,y,Math.sin(b)*radius,0,0)}draw(data,col)}
 const slots=sceneSlots(cards.length,mode);
 const models=cards.slice(0,6).map((c,i)=>{const k=sceneIllustration(c);const [x,y,z]=slots[i];return k?makeModel(k,x,mode==="salad"?.20:mode==="chef"?.10:mode==="grill"?.26:y-.20,z):[]});
 const palette=scenePalette(mode);
 recording=true;
  box(0,-.19,0,4.1,.25,2.9,palette.table);
  if(mode==="chef"||mode==="salad"){const radius=mode==="chef"?1.71:1.48;disc(radius,-.060,palette.table.map(v=>v*.76) as C);disc(radius*.95,-.055,palette.table.map(v=>v*.53) as C)}
  if(mode==="salad"){disc(1.25,.16,[.88,.89,.82]);const data:number[]=[];const profile:[[number,number],[number,number],[number,number],[number,number],[number,number],[number,number]]=[[.73,.04],[1.10,.12],[1.40,.40],[1.42,.47],[1.32,.46],[1.02,.18]];for(let j=0;j<profile.length-1;j++){const [r0,y0]=profile[j],[r1,y1]=profile[j+1];for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;const p=(r:number,h:number,t:number):V=>[r*Math.cos(t),h,r*Math.sin(t)];data.push(...p(r0,y0,a),0,0,...p(r0,y0,b),1,0,...p(r1,y1,b),1,1,...p(r0,y0,a),0,0,...p(r1,y1,b),1,1,...p(r1,y1,a),0,1)}}draw(data,[.86,.89,.81],undefined,.36,.015)}
  else if(mode==="chef"){disc(1.65,.02,[.56,.57,.58]);disc(1.58,.06,[.94,.91,.85]);disc(1.23,.08,[.77,.76,.70])}
  else if(mode==="grill"){box(0,.08,0,3.4,.24,2.2,[.18,.18,.19]);for(let i=0;i<13;i++)box(-1.5+i*.25,.23,0,.09,.07,2,[.53,.51,.48])}
  else if(mode==="snack"||mode==="table"){
    const tray=mode==="snack"
    box(0,.025,0,3.62,.16,2.32,tray?[.61,.41,.24]:[.12,.20,.33])
    box(0,.11,0,3.50,.035,2.20,tray?[.87,.74,.55]:[.74,.79,.85])
    for(const [x,,z] of slots){
      box(x,.14,z,1.04,.038,.95,tray?[.98,.93,.81]:[.43,.54,.65])
      box(x,.17,z,.98,.035,.89,[.98,.97,.93])
    }
  }
  else{const cold=mode==="cold"||mode==="juice",color:C=cold?[.33,.48,.58]:[.39,.23,.14];box(0,1,-.92,3.65,2.15,.14,color);for(const y of [.18,1.23,2.18])box(0,y,-.4,3.65,.09,1.12,color);for(const x of [-1.8,1.8])box(x,1,-.4,.12,2.22,1.12,color)}
 recording=false;materials.clear();
 function render(){
  if(disposed||gl.isContextLost())return;const start=performance.now();drawCalls=0;const before=uploads;const [w,h]=sceneRasterSize(canvas.clientWidth);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(...palette.background,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(uAngle,angle*Math.PI/180);gl.uniform2f(uTarget,targetX,targetZ);gl.uniform1f(uZoom,zoom*(1+.22*closeUp));gl.uniform1f(uAspect,w/h);gl.uniform1f(uLift,0);gl.uniform1f(uPitch,pitch);gl.uniform1f(uSpread,0);
  for(const m of stage)draw(m.vertices,m.color,undefined,m.gloss,m.grain);
  let volumes=0,planes=0;gl.uniform1f(uLift,lift);slots.forEach(([x,y,z],i)=>{const c=cards[i];
    gl.uniform1f(uLift,lift+spread*(i%3)*.32);
    gl.uniform1f(uSpread,spread*((i%3)-1)*.34);
    const scan=scans.get(c.id);if(scan){volumes++;draw(scan.vertices,[1,1,1],scan.texture,.18,0,true);return}const photo=photos.get(c.id),tex=photo?.texture;if(models[i]?.length){volumes++;for(const mesh of models[i])draw(mesh.v,mesh.color,undefined,mesh.gloss,mesh.grain);return}if(!tex||!photo)return;planes++;if(c.cutout&&(mode==="chef"||mode==="grill"||mode==="salad"||mode==="table"||mode==="snack")){const h=mode==="salad"?.25:mode==="chef"?.12:mode==="grill"?.32:.20,[w,d]=fitScenePhoto(photo.width,photo.height,1.02,.80);quad([x-w/2,h,z+d/2],[x+w/2,h,z+d/2],[x+w/2,h,z-d/2],[x-w/2,h,z-d/2],[1,1,1],tex)}else{const [w,h]=fitScenePhoto(photo.width,photo.height,1.02,.61);if(!c.cutout)box(x,y-.08,z,1,.08,.66,[.28,.29,.29]);quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],[1,1,1],tex)}})
  canvas.dataset.productVolumes=String(volumes);canvas.dataset.photoPlanes=String(planes);
  canvas.dataset.gpuGeometryBytes=String(cachedBytes);canvas.dataset.gpuUploads=String(uploads-before);canvas.dataset.drawCalls=String(drawCalls);canvas.dataset.frameCount=String(++frameCount);canvas.dataset.cpuRenderMs=String(Math.round((performance.now()-start)*100)/100);
 }
 function requestRender(){if(disposed||renderFrame||frame)return;renderFrame=requestAnimationFrame(()=>{renderFrame=0;render()})}
 if(typeof ResizeObserver!=="undefined"){resizeObserver=new ResizeObserver(requestRender);resizeObserver.observe(canvas)}
 for(const card of cards.slice(0,6)){
  if(sceneIllustration(card))continue
  const source=card.cutout?"data:image/png;base64,"+card.cutout:card.photo?"data:image/jpeg;base64,"+card.photo:card.referencePath&&localReferenceTexture(card.referencePath)?card.referencePath:null;
  if(!source||photos.has(card.id))continue;const img=new Image();images.push(img);
  img.onload=()=>{if(disposed||gl.isContextLost()||scans.has(card.id))return;let t:WebGLTexture|null=null;
   try{const max=Math.min(SCENE_GPU_TEXTURE_EDGE,gl.getParameter(gl.MAX_TEXTURE_SIZE)),w=img.naturalWidth,h=img.naturalHeight;
    if(!w||!h||!max||w*h>16_000_000)return;const [fw,fh]=fitScenePhoto(w,h,max,max);
    const surface=document.createElement("canvas");surface.width=Math.max(1,Math.round(fw));surface.height=Math.max(1,Math.round(fh));
    const ctx=surface.getContext("2d");if(!ctx)return;ctx.drawImage(img,0,0,surface.width,surface.height);
    t=gl.createTexture();if(!t)return;gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(gl.getError()!==gl.NO_ERROR)throw Error("TEXTURE_UPLOAD");
    textures.push(t);photos.set(card.id,{texture:t,width:w,height:h});t=null;requestRender()
   }catch{if(t)gl.deleteTexture(t);/* preserve the lightweight model/fallback */}
  };img.src=source
 }

 // Venue-owned photos and cutouts take priority; otherwise exact source scan supersedes generic reference.
 if(cards.some(c=>!c.photo&&!c.cutout&&scanSourceFor(c.name)))void loadApprovedScans().then(rows=>{
  if(disposed)return;
  for(const [i,card] of cards.slice(0,6).entries()){
   if(card.photo||card.cutout)continue;const source=scanSourceFor(card.name),row=rows.find(r=>r.asset===source);if(!row)continue;
   void loadDiningScan(row,scanAbort.signal).then(({vertices,texture})=>{
    if(disposed)return;const [x,y,z]=slots[i],ground=mode==="salad"?.20:mode==="chef"?.10:mode==="grill"?.26:y-.20,scale=mode==="salad"?.53:mode==="chef"?(i===0?.90:.63):.78;
    for(let k=0;k<vertices.length;k+=5){vertices[k]=vertices[k]*scale+x;vertices[k+1]=vertices[k+1]*scale+ground;vertices[k+2]=vertices[k+2]*scale+z}
    const url=URL.createObjectURL(texture);scanUrls.add(url);const img=new Image();images.push(img);
    const release=()=>{URL.revokeObjectURL(url);scanUrls.delete(url)};
    img.onerror=release;img.onload=()=>{release();if(disposed||gl.isContextLost()||img.naturalWidth>768||img.naturalHeight>768||!img.naturalWidth||!img.naturalHeight)return;let t:WebGLTexture|null=null;
     try{t=gl.createTexture();if(!t)return;gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(gl.getError()!==gl.NO_ERROR)throw Error("SCAN_TEXTURE");const old=photos.get(card.id);if(old){gl.deleteTexture(old.texture);const i=textures.indexOf(old.texture);if(i>=0)textures.splice(i,1);photos.delete(card.id)}textures.push(t);scans.set(card.id,{vertices,texture:t,asset:row.asset});t=null;canvas.dataset.scanCount=String(scans.size);onScans?.([...new Set([...scans.values()].map(s=>s.asset))]);requestRender()}catch{if(t)gl.deleteTexture(t)}
    };img.src=url
   }).catch(()=>{/* photo or procedural fallback stays visible */})
  }
 });
 function animateArrival(){if(reduced||!cards.length){render();return}const start=performance.now();const tick=(now:number)=>{if(disposed)return;const p=Math.min(1,(now-start)/280);lift=.25*(1-p)**3;render();if(p<1)frame=requestAnimationFrame(tick);else{lift=0;frame=0}};frame=requestAnimationFrame(tick)}
 animateArrival();
 function focus(id:string){
   cancelAnimationFrame(focusFrame);
   const index=cards.findIndex(c=>c.id===id);
   const slot=slots[index];
   const x=slot?.[0]??0,z=slot?.[2]??0,amount=slot?1:0;
   const fromX=targetX,fromZ=targetZ,from=closeUp;
   if(x===fromX&&z===fromZ&&amount===from)return;
   const start=performance.now();
   function move(now:number){
     if(disposed)return;
     const t=reduced?1:Math.min(1,Math.max(0,(now-start)/260));
     const k=1-(1-t)**3;
     targetX=t===1?x:fromX+(x-fromX)*k;
     targetZ=t===1?z:fromZ+(z-fromZ)*k;
     closeUp=t===1?amount:from+(amount-from)*k;
     requestRender();
     focusFrame=t<1?requestAnimationFrame(move):0
   }
   move(start)
 }
 return {focus,draw:(a:number,z:number,elevation=.495,separation=0)=>{
   pitch=Number.isFinite(elevation)?Math.min(Math.PI/2,Math.max(.16,elevation)):.495;
   spread=Number.isFinite(separation)?Math.min(1,Math.max(0,separation)):0;
   angle=Number.isFinite(a)?a%360:0;zoom=Number.isFinite(z)?Math.min(1.4,Math.max(.7,z)):1;requestRender()},dispose:destroy};
 }catch(e){destroy();throw e}
}
