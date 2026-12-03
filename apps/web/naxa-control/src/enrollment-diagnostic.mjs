// Diagnostic only, for an unverified enrollment whose secret the user already sees.
// Never sends, logs, stores or displays any computed OTP. Supabase remains sole authority.
export async function diagnoseEnrollmentCode(secret,code,at=Date.now(),subtle=globalThis.crypto?.subtle){
 if(!subtle||typeof secret!=='string'||!/^[A-Z2-7]{16,128}$/i.test(secret)||!/^\d{6}$/.test(code)||!Number.isFinite(at)||at<60000)return 'unavailable';
 try{
  const bytes=[];let value=0,bits=0;
  for(const ch of secret.toUpperCase()){value=(value<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);bits+=5;if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}}
  const key=await subtle.importKey('raw',Uint8Array.from(bytes),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  let match=false;
  for(const offset of [-1,0,1]){
   const counter=new ArrayBuffer(8);new DataView(counter).setBigUint64(0,BigInt(Math.floor(at/30000)+offset));
   const digest=new Uint8Array(await subtle.sign('HMAC',key,counter)),i=digest[digest.length-1]&15;
   const n=new DataView(digest.buffer).getUint32(i)&0x7fffffff;
   if(String(n%1000000).padStart(6,'0')===code)match=true;
  }
  return match?'match':'mismatch';
 }catch{return 'unavailable'}
}
