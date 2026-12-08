// Original procedural, unbranded illustration library. No photos, external meshes or recipes.
// Only exact normalized labels select an illustrative model; never infer food ingredients.
export type Vec=[number,number,number];export type RGB=[number,number,number];
export type ModelKey="ndole"|"eru"|"mbongo"|"koki"|"kondre"|"poulet-dg"|"fish"|"chicken"|"pork"|"soya"|"beef"|"shrimp"|"plantain"|"rice"|"miondo"|"manioc"|"fries"|"sauce"|"wine"|"champagne"|"whisky"|"beer"|"juice"|"water"|"soda";
export type Mesh={v:number[];color:RGB;gloss:number;grain:number};
const aliases:Record<ModelKey,string[]>={ndole:["ndole","ndole a la camerounaise"],eru:["eru","okok"],mbongo:["mbongo tchobi","mbongo"],koki:["koki"],kondre:["kondre"],"poulet-dg":["poulet dg"],fish:["poisson braise","poisson grille","poisson"],chicken:["poulet braise","poulet grille","poulet"],pork:["porc braise","porc grille"],soya:["soya","brochettes de boeuf","brochette de boeuf"],beef:["boeuf","viande de boeuf"],shrimp:["crevettes","crevette"],plantain:["plantains","plantains murs","plantain mur","plantains frits","plantains verts"],rice:["riz","riz blanc"],miondo:["miondo"],manioc:["baton de manioc","manioc","bobolo"],fries:["frites"],sauce:["sauce maison","piment","sauce pimentee"],wine:["vin","vin rouge","vin blanc","vin rose"],champagne:["champagne"],whisky:["whisky","whiskey"],beer:["biere"],juice:["jus de gingembre","jus naturel","jus d ananas","jus d ananas naturel","folere","jus de mangue","jus de bissap"],water:["eau","eau minerale"],soda:["soda","boisson gazeuse"]};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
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
const foods=new Set<ModelKey>(["ndole","eru","mbongo","koki","kondre","poulet-dg","fish","chicken","pork","soya","beef","shrimp","plantain","rice","miondo","manioc","fries","sauce"]);
export function modelIsFood(k:ModelKey){return foods.has(k)}
export function makeModel(k:ModelKey,x=0,y=0,z=0):Mesh[]{
 const out:Mesh[]=[];const e=(dx:number,dy:number,dz:number,sx:number,sy:number,sz:number,color:RGB,seed=0,grain=.35,gloss=.15,tilt=0)=>out.push(ellipsoid(x+dx,y+dy,z+dz,sx,sy,sz,color,seed,grain,gloss,tilt));
 const swirl=(n:number,col:RGB[],sx:number,sy:number,sz:number)=>{for(let i=0;i<n;i++){const a=i*2.399963,r=.38*Math.sqrt((i+.5)/n);e(r*Math.cos(a),sy*.8+(i%4)*.012,r*Math.sin(a),sx,sy,sz,col[i%col.length],i,.52,.1,a)}};
 switch(k){
 case"ndole":case"eru":case"mbongo":case"koki":case"kondre":case"poulet-dg":{const pal=k==="ndole"||k==="eru"?greens:k==="koki"?gold:k==="mbongo"?[[.17,.11,.07],[.28,.16,.10]] as RGB[]:brown;e(0,.10,0,.54,.15,.39,pal[0],3,.6,.2);swirl(19,pal,.16,.064,.10);break;}
 case"fish":{e(0,.12,0,.54,.14,.21,[.54,.33,.14],1,.66,.25);e(-.45,.13,0,.16,.11,.17,[.45,.27,.12],2,.52);e(.57,.08,0,.16,.05,.20,[.39,.22,.10],4,.4,.1,.55);e(-.49,.18,-.10,.026,.025,.026,[.05,.04,.03],0,0,.65);for(let i=0;i<5;i++)e(-.24+i*.13,.23,0,.026,.012,.16,[.18,.09,.04],i,.2,.05,.25);break}
 case"chicken":e(0,.17,0,.34,.24,.30,gold[1],2,.7,.35);for(const i of [-1,1]){e(i*.26,.10,.12,.27,.10,.11,brown[1],i,.55,.3,i*.55);e(i*.2,.12,-.18,.18,.09,.12,gold[0],i,.55,.3,-i*.55)}break;
 case"pork":case"beef":case"soya":for(let i=0;i<(k==="soya"?6:5);i++)e((i-2.5)*.16,.12,(i%2)*.10-.05,.11,.11,.12,brown[i%3],i,.64,.28,.3*i);if(k==="soya")e(0,.04,0,.65,.025,.024,[.69,.52,.30],0,.12,.05);break;
 case"shrimp":for(let j=0;j<3;j++)for(let i=0;i<6;i++){const a=i*.54;e((j-1)*.29+.10*Math.cos(a),.085,.1*Math.sin(a)+(j%2)*.08,.064,.065,.064,[.91-i*.035,.43+i*.035,.25+i*.045],i,.25,.3)}break;
 case"plantain":for(let i=0;i<5;i++)e((i-2)*.19,.085,(i%2)*.12-.06,.14,.065,.095,gold[i%3],i,.31,.3,-.45);break;
 case"rice":e(0,.10,0,.36,.16,.31,[.9,.86,.72],1,.25,.1);swirl(30,[[.98,.95,.85],[.88,.84,.74]],.07,.026,.025);break;
 case"miondo":case"manioc":for(let i=0;i<4;i++)e((i-1.5)*.17,.07,0,k==="miondo"?.075:.13,.07,.35,[.91,.86,.66],i,.18,.28,-.2);break;
 case"fries":for(let i=0;i<10;i++)e((i%5-2)*.15,.05+Math.floor(i/5)*.06,(i%3-1)*.12,.20,.04,.04,gold[i%3],i,.35,.22,i*.67);break;
 case"sauce":out.push(lathe(x,y,z,[[0,0],[.20,0],[.23,.07],[.25,.17],[.23,.19],[0,.19]],[.64,.19,.075],.6,.2));break;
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
