// Local encoding only; no fetch, storage or external image source.
// qrcode-generator js2.0.4, MIT, pinned upstream commit 83b7e8fe3fddd3b0368dbafd6ce56995bd25e3c8.
import qrcode from './vendor/qrcode-generator.mjs';
// Cross-check the provider's provisioning contract before constructing our labelled local QR.
export function assertProviderTotp(secret,uri){
 if(uri===undefined||uri===null)return false; // older response/isolated fixtures: retain standard TOTP defaults
 if(typeof uri!=='string'||uri.length>2048)throw Error('INVALID_ENROLLMENT_URI');
 let u;try{u=new URL(uri)}catch{throw Error('INVALID_ENROLLMENT_URI')}
 if(u.protocol!=='otpauth:'||u.hostname!=='totp'||u.username||u.password||u.port||u.hash)throw Error('INVALID_ENROLLMENT_URI');
 const p=u.searchParams;
 for(const k of ['secret','algorithm','digits','period'])if(p.getAll(k).length>1)throw Error('INVALID_ENROLLMENT_URI');
 if((p.get('secret')??'').toUpperCase()!==secret.toUpperCase()||(p.get('algorithm')??'SHA1').toUpperCase()!=='SHA1'||(p.get('digits')??'6')!=='6'||(p.get('period')??'30')!=='30')throw Error('INVALID_ENROLLMENT_URI');
 return true;
}
export function enrollmentUri(secret,label='My NAXA'){
 if(typeof secret!=='string'||!/^[A-Z2-7]{16,128}$/.test(secret))throw Error('INVALID_ENROLLMENT_KEY');
 if(typeof label!=='string'||!/^My NAXA(?: [A-F0-9]{8})?$/.test(label))throw Error('INVALID_ENROLLMENT_LABEL');
 return 'otpauth://totp/NAXA%20CONTROL:'+encodeURIComponent(label)+'?secret='+secret+'&issuer=NAXA%20CONTROL&algorithm=SHA1&digits=6&period=30';
}
export function enrollmentMatrix(secret,label){
 const qr=qrcode(0,'M');qr.addData(enrollmentUri(secret,label),'Byte');qr.make();
 const size=qr.getModuleCount();return Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>qr.isDark(y,x)));
}
export function enrollmentQrImage(secret,label){
 const matrix=enrollmentMatrix(secret,label),size=matrix.length+8;
 let path='';
 for(let y=0;y<matrix.length;y++)for(let x=0;x<matrix.length;x++)if(matrix[y][x])path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="white"/><path fill="black" d="'+path+'"/></svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
