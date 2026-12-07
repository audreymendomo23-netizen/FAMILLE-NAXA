// Ephemeral signing keys for disposable CI only.
import {generateKeyPairSync,sign} from 'node:crypto';
import {createIdentityVerifier} from './identity-verifier.mjs';
import {createSessionDirectory} from './session-directory-reference.mjs';
export function signedFixture({subject,sessionId,clock}){
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const {privateKey:wrong}=generateKeyPairSync('rsa',{modulusLength:2048});
 const now=Math.floor(clock().getTime()/1000),issuer='https://identity.example.test',audience='naxa360';
 const claims={iss:issuer,aud:audience,sub:subject,sid:sessionId,iat:now-1,exp:now+120};
 const token=(over={},bad=false)=>{const a=Buffer.from(JSON.stringify({alg:'RS256',kid:'fixture',typ:'JWT'})).toString('base64url'),b=Buffer.from(JSON.stringify({...claims,...over})).toString('base64url');return a+'.'+b+'.'+sign('RSA-SHA256',Buffer.from(a+'.'+b),bad?wrong:privateKey).toString('base64url')};
 const authenticate=createIdentityVerifier({issuer,audience,keys:{fixture:publicKey.export({type:'spki',format:'pem'})},resolveSession:createSessionDirectory({role:'n360_session_ci',clock}),clock:()=>clock().getTime(),maxAgeSeconds:180,clockSkewSeconds:0});
 return {token,authenticate};
}
