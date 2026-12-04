import {verifier} from './service.mjs';
import {createEdgeHandler} from './edge-handler.mjs';
import {createBootikService} from './service.mjs';
const value=await verifier('bootik-runtime-probe','00000000000000000000000000000000');
if(!/^[0-9a-f]{128}$/.test(value))throw Error('SCRYPT_INCOMPATIBLE');
const h=createEdgeHandler({enabled:false,getService:()=>{throw Error('MUST_NOT_INIT')}});
const r=await h(new Request('https://fixture.invalid/bootik-gateway/login',{method:'POST',body:'{"app_id":"BOOTIK"}'}));
if(r.status!==503||typeof createBootikService!=='function')throw Error('GATEWAY_BOUNDARY');
console.log('BOOTIK_DENO_BUNDLE_AND_SCRYPT_PASS');
