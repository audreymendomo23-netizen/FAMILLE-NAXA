// A bounded local WebGL stage: generic geometry, actual venue photos as flat textures.
// No inferred food models, no external URLs, no render loop or order mutations.
export type SceneCard={id:string;name:string;photo:string|null};
type V=[number,number,number];type C=[number,number,number];
const shaderVS=`attribute vec3 aPosition;attribute vec2 aUV;uniform float uAngle;uniform float uZoom;uniform float uAspect;varying vec2 vUV;void main(){float c=cos(uAngle),s=sin(uAngle);vec3 p=vec3(c*aPosition.x+s*aPosition.z,aPosition.y,-s*aPosition.x+c*aPosition.z);float y=.88*p.y-.475*p.z;float z=.475*p.y+.88*p.z;float d=6.4-z;gl_Position=vec4(p.x*3.0*uZoom/uAspect,(y-.55)*3.0*uZoom,d*.75-1.0,d);vUV=aUV;}`;
const shaderFS=`precision mediump float;uniform sampler2D uTex;uniform vec3 uColor;uniform float uPhoto;varying vec2 vUV;void main(){gl_FragColor=vec4(mix(uColor,texture2D(uTex,vUV).rgb,uPhoto),1.0);}`;
export function sceneSlots(count:number,mode:string):V[]{
 const n=Math.min(6,Math.max(0,count));return Array.from({length:n},(_,i)=>mode==="chef"||mode==="grill"?[Math.cos(i*2*Math.PI/n)*1.05,.49,Math.sin(i*2*Math.PI/n)*.78] as V:[(i%3-1)*1.12,.45+Math.floor(i/3)*1.05,-.45] as V);
}
export function createDiningScene(canvas:HTMLCanvasElement,mode:string,cards:SceneCard[],onLost:()=>void){
 const gl=canvas.getContext("webgl",{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false,powerPreference:"low-power"});
 if(!gl)throw Error("WEBGL_UNAVAILABLE");
 let disposed=false,angle=0,zoom=1;
 const shaders:WebGLShader[]=[],textures:WebGLTexture[]=[],buffers:WebGLBuffer[]=[],images:HTMLImageElement[]=[];let program:WebGLProgram|null=null;
 const destroy=()=>{if(disposed)return;disposed=true;canvas.removeEventListener("webglcontextlost",lost);for(const img of images){img.onload=null;img.onerror=null}for(const t of textures)gl.deleteTexture(t);for(const b of buffers)gl.deleteBuffer(b);for(const s of shaders)gl.deleteShader(s);if(program)gl.deleteProgram(program);};
 const lost=(event:Event)=>{event.preventDefault();destroy();onLost()};
 canvas.addEventListener("webglcontextlost",lost);
 try{
 function compile(type:number,source:string){const sh=gl.createShader(type);if(!sh)throw Error("SHADER");shaders.push(sh);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error("SHADER");return sh;}
 program=gl.createProgram();if(!program)throw Error("PROGRAM");gl.attachShader(program,compile(gl.VERTEX_SHADER,shaderVS));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,shaderFS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("PROGRAM");gl.useProgram(program);
 const position=gl.getAttribLocation(program,"aPosition"),uv=gl.getAttribLocation(program,"aUV");
 const uAngle=gl.getUniformLocation(program,"uAngle"),uZoom=gl.getUniformLocation(program,"uZoom"),uAspect=gl.getUniformLocation(program,"uAspect"),uColor=gl.getUniformLocation(program,"uColor"),uPhoto=gl.getUniformLocation(program,"uPhoto"),uTex=gl.getUniformLocation(program,"uTex");
 const buffer=gl.createBuffer();if(!buffer)throw Error("BUFFER");buffers.push(buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(position);gl.enableVertexAttribArray(uv);
 gl.vertexAttribPointer(position,3,gl.FLOAT,false,20,0);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,20,12);gl.uniform1i(uTex,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 const blank=gl.createTexture();if(!blank)throw Error("TEXTURE");textures.push(blank);gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 const photos=new Map<string,WebGLTexture>();
 function draw(vertices:number[],color:C,texture?:WebGLTexture){gl.bindTexture(gl.TEXTURE_2D,texture??blank);gl.uniform3fv(uColor,color);gl.uniform1f(uPhoto,texture?1:0);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,vertices.length/5);}
 function quad(a:V,b:V,c:V,d:V,col:C,texture?:WebGLTexture){draw([...a,0,0,...b,1,0,...c,1,1,...a,0,0,...c,1,1,...d,0,1],col,texture)}
 function box(x:number,y:number,z:number,w:number,h:number,depth:number,col:C){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=z-depth/2,f=z+depth/2;const shade=(s:number)=>col.map(v=>v*s) as C;
  quad([l,b,f],[r,b,f],[r,t,f],[l,t,f],col);quad([r,b,k],[l,b,k],[l,t,k],[r,t,k],shade(.72));quad([l,b,k],[l,b,f],[l,t,f],[l,t,k],shade(.78));quad([r,b,f],[r,b,k],[r,t,k],[r,t,f],shade(.84));quad([l,t,f],[r,t,f],[r,t,k],[l,t,k],shade(1));quad([l,b,k],[r,b,k],[r,b,f],[l,b,f],shade(.64));
 }
 function disc(radius:number,y:number,col:C){const data:number[]=[];for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;data.push(0,y,0,0,0,Math.cos(a)*radius,y,Math.sin(a)*radius,0,0,Math.cos(b)*radius,y,Math.sin(b)*radius,0,0)}draw(data,col)}
 const slots=sceneSlots(cards.length,mode);
 function render(){
  if(disposed||gl.isContextLost())return;const w=Math.min(960,Math.max(240,canvas.clientWidth||480)),h=Math.round(w*.66);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(.075,.11,.16,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(uAngle,angle*Math.PI/180);gl.uniform1f(uZoom,zoom);gl.uniform1f(uAspect,w/h);
  box(0,-.19,0,4.1,.25,2.9,[.24,.17,.12]);
  if(mode==="chef"){disc(1.65,.02,[.56,.57,.58]);disc(1.58,.06,[.94,.91,.85]);disc(1.23,.08,[.77,.76,.70])}
  else if(mode==="grill"){box(0,.08,0,3.4,.24,2.2,[.18,.18,.19]);for(let i=0;i<13;i++)box(-1.5+i*.25,.23,0,.09,.07,2,[.53,.51,.48])}
  else{const cold=mode==="cold"||mode==="juice",color:C=cold?[.33,.48,.58]:[.39,.23,.14];box(0,1,-.92,3.65,2.15,.14,color);for(const y of [.18,1.23,2.18])box(0,y,-.4,3.65,.09,1.12,color);for(const x of [-1.8,1.8])box(x,1,-.4,.12,2.22,1.12,color)}
  slots.forEach(([x,y,z],i)=>{const c=cards[i];const tex=photos.get(c.id);if(!tex)return;box(x,y-.08,z,1,.08,.66,[.28,.29,.29]);quad([x-.51,y,z],[x+.51,y,z],[x+.51,y+.61,z],[x-.51,y+.61,z],[1,1,1],tex)})
 }
 for(const card of cards.slice(0,6)){if(!card.photo||photos.has(card.id))continue;const img=new Image();images.push(img);img.onload=()=>{if(disposed)return;const t=gl.createTexture();if(!t)return;textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);photos.set(card.id,t);render()};img.src="data:image/jpeg;base64,"+card.photo}
 render();
 return {draw:(a:number,z:number)=>{angle=a;zoom=z;render()},dispose:destroy};
 }catch(e){destroy();throw e}
}
