// WGS84 local plot boundary. Small-area approximation, never a cadastral survey.
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(a,b,c)=>Math.abs(cross(a,b,c))<1e-14&&c[0]>=Math.min(a[0],b[0])-1e-12&&c[0]<=Math.max(a[0],b[0])+1e-12&&c[1]>=Math.min(a[1],b[1])-1e-12&&c[1]<=Math.max(a[1],b[1])+1e-12;
function intersects(a,b,c,d){const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),z=cross(c,d,b);return u*v<0&&w*z<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)}
export function boundary(points){
 if(!Array.isArray(points)||points.length<3||points.length>200||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=80))return null;
 const ring=points.map(p=>[...p]);if(ring.length>3&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop();
 const n=ring.length;if(n<3||new Set(ring.map(p=>p.join(','))).size!==n)return null;
 const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);if(Math.max(...xs)-Math.min(...xs)>0.5||Math.max(...ys)-Math.min(...ys)>0.5)return null;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(j===i+1||i===0&&j===n-1)continue;if(intersects(ring[i],ring[(i+1)%n],ring[j],ring[(j+1)%n]))return null}
 const rad=Math.PI/180,R=6371008.8,lat=ys.reduce((a,b)=>a+b,0)/n*rad;
 const local=ring.map(p=>[(p[0]-ring[0][0])*rad*R*Math.cos(lat),(p[1]-ring[0][1])*rad*R]);
 let twice=0;for(let i=0;i<n;i++){const a=local[i],b=local[(i+1)%n];twice+=a[0]*b[1]-b[0]*a[1]}
 const areaM2=Math.round(Math.abs(twice)/2);if(areaM2<1)return null;
 return {geometry:{type:'Polygon',coordinates:[[...ring,[...ring[0]]]]},areaM2,method:'local_equirectangular_estimate',surveyVerified:false};
}
