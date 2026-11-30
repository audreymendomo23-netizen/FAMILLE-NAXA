// Qualification only. Public service, one request per cycle, synthetic data.
import assert from 'node:assert/strict';
import {X509Certificate} from 'node:crypto';
import {sha} from './protocol.mjs';
import {timestampRequest,verifyTimestamp} from './timestamp.mjs';
const caUrl='https://freetsa.org/files/cacert.pem',tsaUrl='https://freetsa.org/files/tsa.crt';
const caHash='2151b61137ffa86bf664691ba67e7da0b19f98c758e3d228d5d8ebf27e044438',tsaHash='8bfb0305bb64e2571ca507552ef3245cb1c2fee8728e0ff8689225081ea13467';
async function cert(url,expected){
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});assert.ok(r.ok,'TSA certificate unavailable');
 const body=Buffer.from(await r.arrayBuffer());assert.ok(body.length<131072);
 const x=new X509Certificate(body);
 // Provider publishes SHA256 checksums. Accept the exact published file checksum
 // or the equivalent DER certificate fingerprint; never a dynamically accepted hash.
 assert.ok([sha(body),sha(x.raw)].includes(expected),'TSA certificate pin mismatch');
 return {pem:x.toString(),raw:x.raw};
}
export async function externalTsa(receipt,trust){
 assert.equal(process.env.GITHUB_ACTIONS,'true');
 const [ca,tsa]=await Promise.all([cert(caUrl,caHash),cert(tsaUrl,tsaHash)]);
 assert.ok(new X509Certificate(tsa.raw).verify(new X509Certificate(ca.raw).publicKey),'TSA chain mismatch');
 const req=await timestampRequest(receipt,trust);
 const r=await fetch('https://freetsa.org/tsr',{method:'POST',redirect:'error',headers:{'Content-Type':'application/timestamp-query','Accept':'application/timestamp-reply'},body:req,signal:AbortSignal.timeout(30000)});
 assert.ok(r.ok,'TSA unavailable');assert.match(r.headers.get('content-type')||'',/application\/timestamp-reply/i);
 const der=Buffer.from(await r.arrayBuffer());assert.ok(der.length<=262144);
 const stamp=await verifyTimestamp(receipt,trust,der,ca.pem);
 assert.equal(stamp.format,'RFC3161');assert.equal(stamp.official,false);
 console.log('COTIZ_DRAW_EXTERNAL_TSA_SYNTHETIC_IMPRINT_WINDOW_PASS',stamp.at,stamp.imprint);
 return {ca:ca.pem,stamp,der};
}
