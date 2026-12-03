// Local encoding only; no fetch, storage or external image source.
// qrcode-generator js2.0.4, MIT, pinned upstream commit 83b7e8fe3fddd3b0368dbafd6ce56995bd25e3c8.
import qrcode from './vendor/qrcode-generator.mjs';
export function enrollmentUri(secret){
 if(typeof secret!=='string'||!/^[A-Z2-7]{16,128}$/.test(secret))throw Error('INVALID_ENROLLMENT_KEY');
 return 'otpauth://totp/NAXA%20CONTROL:My%20NAXA?secret='+secret+'&issuer=NAXA%20CONTROL&algorithm=SHA1&digits=6&period=30';
}
export function enrollmentMatrix(secret){
 const qr=qrcode(0,'M');qr.addData(enrollmentUri(secret),'Byte');qr.make();
 const size=qr.getModuleCount();return Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>qr.isDark(y,x)));
}
export function enrollmentQrImage(secret){
 const matrix=enrollmentMatrix(secret),size=matrix.length+8;
 let path='';
 for(let y=0;y<matrix.length;y++)for(let x=0;x<matrix.length;x++)if(matrix[y][x])path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="white"/><path fill="black" d="'+path+'"/></svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
