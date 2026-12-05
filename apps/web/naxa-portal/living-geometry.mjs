export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function orbitRadii(w,h){
 if(w>=1000)return {rx:Math.min(w/2-106,h/2-83),ry:Math.min(w/2-106,h/2-83),inner:0};
 return {rx:Math.max(35,w/2-(w<650?38:85)),ry:Math.max(35,h/2-(w<650?46:68)),inner:w<650?.56:.59};
}
export function orbitPoint(i,n,w,h,phase=0){
 const {rx,ry,inner}=orbitRadii(w,h),compact=inner>0,outer=!compact||i%2===0,count=compact?(outer?Math.ceil(n/2):Math.floor(n/2)):n,index=compact?Math.floor(i/2):i;
 const a=-Math.PI/2+index*2*Math.PI/count+phase+(compact&&!outer?.35:0),ratio=outer?1:inner;
 return {x:w/2+Math.cos(a)*rx*ratio,y:h/2+Math.sin(a)*ry*ratio};
}
