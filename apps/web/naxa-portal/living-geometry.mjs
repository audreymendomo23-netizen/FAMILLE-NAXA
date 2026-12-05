export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function orbitPoint(i,n,w,h,phase=0){
 const compact=w<650, outer=!compact||i%2===0, count=compact?(outer?Math.ceil(n/2):Math.floor(n/2)):n, index=compact?Math.floor(i/2):i;
 const a=-Math.PI/2+index*2*Math.PI/count+phase+(compact&&!outer?.35:0);
 const r=Math.min(w/2-(compact?43:85),h/2-(compact?48:65))*(outer?1:.60);
 return {x:w/2+Math.cos(a)*r,y:h/2+Math.sin(a)*r};
}
