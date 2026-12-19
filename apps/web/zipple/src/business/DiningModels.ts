// Original procedural, unbranded illustration library. No photos, external meshes or recipes.
// Only exact normalized labels select an illustrative model; never infer food ingredients.
export type Vec=[number,number,number];export type RGB=[number,number,number];
export type ModelKey="ndole"|"eru"|"mbongo"|"koki"|"kondre"|"poulet-dg"|"fish"|"chicken"|"pork"|"soya"|"beef"|"shrimp"|"plantain"|"rice"|"miondo"|"manioc"|"fries"|"sauce"|"wine"|"champagne"|"whisky"|"beer"|"juice"|"water"|"soda"|"lettuce"|"cabbage"|"tomato"|"cucumber"|"carrot"|"avocado"|"egg"|"corn"|"cheese"|"olive"|"tuna"|"dressing";
export type Mesh={v:number[];color:RGB;gloss:number;grain:number};
const aliases:Record<ModelKey,string[]>={ndole:["ndole","ndole a la camerounaise"],eru:["eru","okok"],mbongo:["mbongo tchobi","mbongo"],koki:["koki"],kondre:["kondre"],"poulet-dg":["poulet dg"],fish:["poisson braise","poisson grille","poisson"],chicken:["poulet braise","poulet grille","poulet"],pork:["porc braise","porc grille"],soya:["soya","brochettes de boeuf","brochette de boeuf"],beef:["boeuf","viande de boeuf"],shrimp:["crevettes","crevette"],plantain:["plantains","plantains murs","plantain mur","plantains frits","plantains verts"],rice:["riz","riz blanc"],miondo:["miondo"],manioc:["baton de manioc","manioc","bobolo"],fries:["frites"],sauce:["sauce maison","piment","sauce pimentee"],wine:["vin","vin rouge","vin blanc","vin rose"],champagne:["champagne"],whisky:["whisky","whiskey"],beer:["biere"],juice:["jus de gingembre","jus naturel","jus d ananas","jus d ananas naturel","folere","jus de mangue","jus de bissap"],water:["eau","eau minerale"],soda:["soda","boisson gazeuse"],lettuce:["laitue","lettuce"],cabbage:["chou","cabbage"],tomato:["tomate","tomates","tomato"],cucumber:["concombre","concombres","cucumber"],carrot:["carotte","carottes","carrot"],avocado:["avocat","avocado"],egg:["oeuf","œuf","egg"],corn:["mais","corn"],cheese:["fromage","cheese"],olive:["olive","olives"],tuna:["thon","tuna"],dressing:["vinaigrette","mayonnaise"]};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/[^a-z0-9]+/g," ").trim();
export function illustrativeModel(name:string):ModelKey|null{const n=norm(name);return (Object.keys(aliases) as ModelKey[]).find(k=>aliases[k].includes(n))??null}
export function containerModel(family:string|null):ModelKey|null{switch(family){case"wine":return "wine";case"spirits":return "whisky";case"juice":return "juice";case"cold":return null;default:return null}}
function point(x:number,y:number,z:number):Vec{return [x,y,z]}
function tri(v:number[],a:Vec,b:Vec,c:Vec){v.push(...a,0,0,...b,1,0,...c,.5,1)}
function quad(v:number[],a:Vec,b:Vec,c:Vec,d:Vec){tri(v,a,b,c);tri(v,a,c,d)}
function lathe(x:number,y:number,z:number,profile:[number,number][],color:RGB,gloss=.2,grain=.15,segments=20):Mesh{
 const v:number[]=[];for(let k=0;k<profile.length-1;k++){const [r0,h0]=profile[k],[r1,h1]=profile[k+1];for(let i=0;i<segments;i++){const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;quad(v,point(x+r0*Math.cos(a),y+h0,z+r0*Math.sin(a)),point(x+r0*Math.cos(b),y+h0,z+r0*Math.sin(b)),point(x+r1*Math.cos(b),y+h1,z+r1*Math.sin(b)),point(x+r1*Math.cos(a),y+h1,z+r1*Math.sin(a)))}}
 return {v,color,gloss,grain};
}
function ellipsoid(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:RGB,seed=0,grain=.35,gloss=.15,tilt=0):Mesh{
 const v:number[]=[];const n=16,m=9;
 const p=(a:number,b:number):Vec=>{const r=1+.07*Math.sin(5*a+seed)*Math.sin(3*b+seed);const X=sx*Math.sin(b)*Math.cos(a)*r,Z=sz*Math.sin(b)*Math.sin(a)*r;return [x+X*Math.cos(tilt)-Z*Math.sin(tilt),y+sy*Math.cos(b)*r,z+X*Math.sin(tilt)+Z*Math.cos(tilt)]};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,c=j*Math.PI/m,d=(j+1)*Math.PI/m;quad(v,p(a,c),p(b,c),p(b,d),p(a,d))}
 return {v,color,gloss,grain};
}
const greens:RGB[]=[[.19,.27,.09],[.26,.36,.12],[.32,.38,.14],[.12,.21,.07]],brown:RGB[]=[[.42,.19,.08],[.55,.29,.12],[.32,.13,.06]],gold:RGB[]=[[.89,.55,.16],[.73,.40,.07],[.98,.73,.28]];
const foods=new Set<ModelKey>(["ndole","eru","mbongo","koki","kondre","poulet-dg","fish","chicken","pork","soya","beef","shrimp","plantain","rice","miondo","manioc","fries","sauce","lettuce","cabbage","tomato","cucumber","carrot","avocado","egg","corn","cheese","olive","tuna","dressing"]);
export function modelIsFood(k:ModelKey){return foods.has(k)}
// Closed, gently curved slices with a dark fried rim and concentric flesh.
function plantains(x:number,y:number,z:number):Mesh[]{
 const bands:Mesh[]=[[.45,.18,.035],[.82,.39,.045],[1,.69,.17],[.95,.55,.08],[.58,.25,.035]].map(color=>({color:color as RGB,v:[],grain:.23,gloss:.23}))
 const profile=[[0,-.04],[.83,-.035],[1,-.012],[.98,.019],[.88,.032],[.68,.038],[.22,.042],[0,.04]]
 for(let j=0;j<5;j++){
  const yaw=-.82+j*.16,tilt=.16+.07*Math.sin(2*j)
  const pt=(i:number,k:number):Vec=>{
   const a=i*Math.PI/10,[r,h]=profile[k],w=r*(1+.041*Math.sin(5*a+j)+.024*Math.cos(7*a))
   const u=.123*w*Math.cos(a),v=.182*w*Math.sin(a),t=h+.02*w*w*Math.cos(2*a)+tilt*u
   return [x+(j-2)*.184+u*Math.cos(yaw)-v*Math.sin(yaw),y+.063+t+j*.011,z+.04*Math.cos(4*j)+u*Math.sin(yaw)+v*Math.cos(yaw)]
  }
  for(let i=0;i<20;i++)for(let k=0;k<7;k++){
    const b=[0,0,1,0,1,2,3][k]
    if(k===0)tri(bands[b].v,pt(i,k),pt(i+1,k+1),pt(i,k+1))
    else if(k===6)tri(bands[b].v,pt(i,k),pt(i+1,k),pt(i,k+1))
    else quad(bands[b].v,pt(i,k),pt(i+1,k),pt(i+1,k+1),pt(i,k+1))
  }
  for(let q=0;q<3;q++){
   const a=q*2.094+j
   const cx=x+(j-2)*.184+.024*Math.cos(a),cz=z+.04*Math.cos(4*j)+.024*Math.sin(a)
   const h=y+.112+j*.011
   tri(bands[4].v,[cx-.009,h,cz],[cx+.009,h,cz],[cx,h,cz+.019])
  }
 }
 return bands
}

// The same surface family has different strand spacing and colour gradients.
// No topping or purchasable option is inferred from a name.
function leafyDish(x:number,y:number,z:number,coarse:boolean):Mesh[]{
 const colors:RGB[]=coarse?[[.095,.165,.046],[.16,.23,.084],[.22,.31,.097],[.27,.35,.14]]:greens
 const result=colors.map(color=>({color,v:[] as number[],gloss:.27,grain:.32}))
 result[0].v.push(...ellipsoid(x,y+.065,z,.409,.083,.318,colors[0],3).v)
 const n=coarse?86:124
 for(let i=0;i<n;i++){
  const angle=i*2.399963,rad=.406*Math.sqrt((i+.4)/n)
  const u=rad*Math.cos(angle),v=.79*rad*Math.sin(angle)
  const h=.035+.123*(1-rad*rad/.166)+.015*Math.sin(i*23)
  const ca=Math.cos(angle),sa=Math.sin(angle)
  const target=result[(i*7+Math.floor(i/7))%4].v
  // Retain three bands of triangles per clump to bound mobile geometry.
  for(let row=0;row<3;row++)for(let col=0;col<8;col++){
   const p=(r:number,c:number):Vec=>{
    const azimuth=(c%8)*Math.PI/4,polar=r*Math.PI/3
    const radius=Math.sin(polar)*(1+.16*Math.sin(3*azimuth+i))
    const a=(coarse?.127:.095)*radius*Math.cos(azimuth),b=(coarse?.062:.046)*radius*Math.sin(azimuth)
    const height=h+(.044+.017*Math.cos(i))*Math.cos(polar)+.014*Math.sin(40*a+i)
    return [x+u+a*ca-b*sa,y+Math.max(.005,height),z+v+a*sa+b*ca]
   }
   if(row===0)tri(target,p(0,col),p(1,col+1),p(1,col))
   else if(row===2)tri(target,p(2,col),p(2,col+1),p(3,col))
   else quad(target,p(row,col),p(row,col+1),p(row+1,col+1),p(row+1,col))
  }
 }
 return result
}

// Rounded cuts with uneven edges. Illustration only, independent of portions and recipes.
function cuts(k:"kondre"|"poulet-dg"|"pork"|"beef",x:number,y:number,z:number):Mesh[]{
 const out:Mesh[]=[]
 const cut=(cx:number,cy:number,cz:number,w:number,h:number,d:number,yaw:number,color:RGB,seed:number)=>{
  const v:number[]=[], c=Math.cos(yaw),s=Math.sin(yaw)
  const round=(t:number)=>Math.sign(t)*Math.pow(Math.abs(t),.64)
  const at=(i:number,j:number):Vec=>{
   if(j===0||j===8)return [x+cx,y+cy+(j===0?h:-h),z+cz]
   const a=(i%18)*Math.PI/9,b=j*Math.PI/8
   const r=round(Math.sin(b))*(1+.09*Math.cos(5*a+seed)+.047*Math.sin(3*b+7*a))
   const u=w*r*round(Math.cos(a)),t=d*r*round(Math.sin(a))*(1+.18*Math.cos(a+seed))
   return [x+cx+c*u-s*t,y+cy+h*(round(Math.cos(b))+.085*r*Math.cos(a*4+seed)),z+cz+s*u+c*t]
  }
  for(let j=0;j<8;j++)for(let i=0;i<18;i++){
   const a=at(i,j),b=at(i+1,j),c1=at(i+1,j+1),d1=at(i,j+1)
   if(j!==0)tri(v,a,b,c1)
   if(j!==7)tri(v,a,c1,d1)
  }
  out.push({v,color,gloss:k==="kondre"?.38:.24,grain:.6})
 }
 if(k==="beef"){
  cut(0,.106,0,.47,.102,.272,-.32,[.354,.147,.067],1)
  for(let i=-2;i<=2;i++)cut(i*.13,.195,-i*.04,.015,.012,.18,.25,[.18,.074,.037],i)
 }else if(k==="pork"){
  for(let i=0;i<3;i++)cut(.035*Math.sin(i*4),.097+i*.009,(i-1)*.214,.42-i*.04,.089,.119,.14-i*.13,brown[i],i+3)
 }else{
  const dg=k==="poulet-dg"
  const palette:RGB[]=dg?[[.65,.26,.086],[.46,.152,.049],[.79,.37,.118]]:[[.27,.15,.09],[.36,.213,.12],[.3,.17,.09]]
  out.push(ellipsoid(x,y+.057,z,.5,.053,.387,palette[1],5,.38,.41))
  const count=dg?10:6
  for(let i=0;i<count;i++){
   const a=i*2.4,r=.36*Math.sqrt(i/count)
   cut(r*Math.cos(a),.15+.12*(1-i/count),.8*r*Math.sin(a),dg?.131:.175,dg?.091:.113,dg?.096:.104,a+.74,palette[i%3],i)
  }
 }
 return out
}
export function makeModel(k:ModelKey,x=0,y=0,z=0):Mesh[]{
 const out:Mesh[]=[];const e=(dx:number,dy:number,dz:number,sx:number,sy:number,sz:number,color:RGB,seed=0,grain=.35,gloss=.15,tilt=0)=>out.push(ellipsoid(x+dx,y+dy,z+dz,sx,sy,sz,color,seed,grain,gloss,tilt));
 const swirl=(n:number,col:RGB[],sx:number,sy:number,sz:number)=>{for(let i=0;i<n;i++){const a=i*2.399963,r=.38*Math.sqrt((i+.5)/n);e(r*Math.cos(a),sy*.8+(i%4)*.012,r*Math.sin(a),sx,sy,sz,col[i%col.length],i,.52,.1,a)}};
 switch(k){
 case"ndole":case"eru":return leafyDish(x,y,z,k==="eru");
 case"kondre":case"poulet-dg":case"pork":case"beef":return cuts(k,x,y,z);
 case"mbongo":case"koki":{const pal=k==="koki"?gold:k==="mbongo"?[[.17,.11,.07],[.28,.16,.10]] as RGB[]:brown;e(0,.10,0,.54,.15,.39,pal[0],3,.6,.2);swirl(19,pal,.16,.064,.10);break;}
 case"fish":{
  e(-.04,.133,0,.5,.13,.206,[.53,.276,.109],1,.52,.28)
  e(-.431,.121,0,.143,.104,.153,[.38,.172,.069],2,.48)
  for(const sign of [-1,1]){
   e(.492,.093,sign*.055,.123,.027,.064,[.39,.17,.054],3,.41,.15,sign*.6)
   e(-.456,.182,sign*.106,.024,.021,.023,[.067,.042,.018],0,.05,.65)
   e(-.193,.069,sign*.195,.152,.017,.046,[.39,.156,.047],1,.4,.15,sign*.45)
  }
  const sear:number[]=[]
  for(let i=0;i<5;i++){
    const edge=(j:number,side:number):Vec=>{
      const t=j/12-.5,u=-.252+i*.114+t*.071+side*.011,w=t*.278
      const h=.133+.13*Math.sqrt(Math.max(0,1-((u+.04)/.5)**2-(w/.206)**2))
      return [x+u,y+h+.006,z+w]
    }
    for(let j=0;j<12;j++)quad(sear,edge(j,-1),edge(j,1),edge(j+1,1),edge(j+1,-1))
  }
  out.push({v:sear,color:[.157,.065,.025],grain:.32,gloss:.12})
  break
 }
 case"chicken":{
  e(0,.197,0,.319,.211,.266,[.66,.279,.066],2,.56,.38)
  for(const i of [-1,1]){
   e(i*.24,.131,.122,.213,.124,.127,brown[1],i,.55,.3,i*.55)
   e(i*.355,.101,.268,.114,.069,.079,[.59,.216,.045],2,.49,.22,i*.82)
   e(i*.227,.107,-.168,.168,.10,.103,[.79,.387,.095],i,.55,.3,-i*.55)
   e(i*.32,.086,-.219,.111,.052,.067,[.34,.117,.03],3,.34,.21,i*.69)
  }
  for(let j=-2;j<=2;j++)e(j*.078,.39-.006*j*j,0,.011,.009,.094,[.29,.091,.026],j,.33,.08,.31)
  break
 }
 case"soya":for(let i=0;i<6;i++)e((i-2.5)*.16,.12,(i%2)*.10-.05,.11,.11,.12,brown[i%3],i,.64,.28,.3*i);e(0,.04,0,.65,.025,.024,[.69,.52,.30],0,.12,.05);break;
 case"shrimp":for(let j=0;j<3;j++)for(let i=0;i<6;i++){const a=i*.54;e((j-1)*.29+.10*Math.cos(a),.085,.1*Math.sin(a)+(j%2)*.08,.064,.065,.064,[.91-i*.035,.43+i*.035,.25+i*.045],i,.25,.3)}break;
 case"plantain":return plantains(x,y,z);
 case"rice":e(0,.10,0,.36,.16,.31,[.9,.86,.72],1,.25,.1);swirl(30,[[.98,.95,.85],[.88,.84,.74]],.07,.026,.025);break;
 case"miondo":case"manioc":for(let i=0;i<4;i++)e((i-1.5)*.17,.07,0,k==="miondo"?.075:.13,.07,.35,[.91,.86,.66],i,.18,.28,-.2);break;
 case"fries":for(let i=0;i<10;i++)e((i%5-2)*.15,.05+Math.floor(i/5)*.06,(i%3-1)*.12,.20,.04,.04,gold[i%3],i,.35,.22,i*.67);break;
 case"lettuce":case"cabbage":{
  const color:RGB=k==="lettuce"?[.31,.56,.16]:[.61,.72,.35];
  for(let j=0;j<7;j++){const a=j*2.39996,r=.22*Math.sqrt((j+.5)/7);const v:number[]=[];
   const p=(u:number,w:number):Vec=>[x+r*Math.cos(a)+u*Math.cos(a)-w*Math.sin(a),y+.06+.14*(u*u/.13)+.025*Math.sin(23*w+j),z+r*Math.sin(a)+u*Math.sin(a)+w*Math.cos(a)];
   for(let i=0;i<8;i++){const u=-.18+i*.045,U=u+.045;const w=.12*(.45+.55*Math.sin((i+.5)*Math.PI/8));quad(v,p(u,-w),p(U,-w),p(U,0),p(u,0));quad(v,p(u,0),p(U,0),p(U,w),p(u,w))}
   out.push({v,color:color.map(q=>q*(.85+.025*j)) as RGB,gloss:.22,grain:.18})
  }break;
 }
 case"tomato":for(let i=0;i<4;i++){e((i%2-.5)*.25,.07,Math.floor(i/2)*.22-.11,.16,.065,.14,[.83,.12,.07],i,.16,.42,i*.5);e((i%2-.5)*.25,.12,Math.floor(i/2)*.22-.11,.10,.012,.085,[.96,.40,.19],i,.3,.18)}break;
 case"cucumber":for(let i=0;i<4;i++){e((i-1.5)*.15,.065,(i%2)*.16-.08,.13,.052,.13,[.15,.39,.10],i,.16,.25);e((i-1.5)*.15,.106,(i%2)*.16-.08,.105,.018,.105,[.73,.83,.43],i,.20,.18)}break;
 case"carrot":for(let i=0;i<6;i++)e((i%3-1)*.15,.05+Math.floor(i/3)*.04,(i%2-.5)*.20,.13,.035,.045,[.91,.39,.045],i,.18,.28,i*.9);break;
 case"avocado":for(let i=0;i<4;i++)e((i-1.5)*.12,.08,(i%2)*.06,.075,.06,.21,[.60,.76,.24],i,.12,.30,-.3);break;
 case"egg":for(const i of [-1,1]){e(i*.16,.075,0,.16,.075,.20,[.96,.93,.84],i,.05,.18);e(i*.16,.132,0,.075,.025,.085,[.95,.65,.12],i,.12,.18)}break;
 case"corn":for(let i=0;i<10;i++)e((i%5-2)*.076,.045+Math.floor(i/5)*.03,(i%3-1)*.085,.046,.04,.048,[.94,.68,.09],i,.12,.36);break;
 case"cheese":for(let i=0;i<5;i++)e((i%3-1)*.13,.05,(i%2-.5)*.18,.10,.045,.09,[.96,.85,.52],i,.12,.12,i*.3);break;
 case"olive":for(let i=0;i<5;i++)e((i%3-1)*.13,.06,(i%2-.5)*.18,.07,.06,.055,[.31,.36,.11],i,.08,.52);break;
 case"tuna":for(let i=0;i<5;i++)e((i%3-1)*.15,.065,(i%2-.5)*.18,.11,.055,.09,[.61,.40,.31],i,.42,.12,i*.4);break;
 case"dressing":out.push(lathe(x,y,z,[[0,0],[.16,0],[.20,.06],[.21,.14],[.19,.16],[0,.16]],[.77,.66,.32],.5,.08));break;
 case"sauce":{
  out.push(lathe(x,y,z,[[0,0],[.137,0],[.143,.018],[.186,.055],[.224,.145],[.223,.158],[.21,.163],[.198,.145],[.16,.04],[0,.035]],[.94,.91,.84],.32,.018,32))
  out.push(lathe(x,y,z,[[0,.134],[.08,.138],[.16,.133],[.196,.138],[.196,.11],[0,.11]],[.62,.135,.036],.55,.28,32))
  break
 }
 default:{
 const glass=k==="juice",clear=k==="water",wine=k==="wine"||k==="champagne",spirit=k==="whisky",beer=k==="beer";
 const liquid:RGB=glass?[.87,.43,.07]:clear?[.39,.65,.79]:wine?[.15,.26,.10]:spirit?[.65,.33,.075]:beer?[.38,.17,.07]:[.27,.42,.52];
 if(glass){out.push(lathe(x,y,z,[[0,0],[.13,0],[.15,.035],[.19,.55],[.195,.58],[.18,.60],[0,.6]],liquid,.82,.03));out.push(lathe(x,y,z,[[.186,.575],[.191,.60],[.181,.62],[.171,.60]],[.85,.82,.66],.8,.02));break;}
 const r=spirit?.24:wine?.19:.17,h=spirit?.53:wine?.76:.58,neck=spirit?.10:.065;
 out.push(lathe(x,y,z,[[0,0],[r*.9,0],[r,.05],[r,h*.76],[r*.92,h*.83],[neck,h*.94],[neck,h+.13],[0,h+.13]],liquid,.8,.04));
 out.push(lathe(x,y,z,[[neck*1.12,h+.10],[neck*1.12,h+.17],[0,h+.17]],wine?[.67,.51,.20]:[.73,.68,.56],.7,.03));
 out.push(lathe(x,y,z,[[r*1.007,h*.26],[r*1.007,h*.61]],spirit?[.8,.71,.52]:[.88,.85,.77],.08,.045));break;
 }}
 return out;
}
