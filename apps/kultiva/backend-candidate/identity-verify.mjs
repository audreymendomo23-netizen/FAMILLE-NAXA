// Isolated candidate for an asymmetric identity provider. The trusted configuration is server-side.
// No discovery from token headers; no embedded public/private keys accepted from callers.
import {createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const decode=x=>{if(!/^[A-Za-z0-9_-]+$/.test(x))throw Error('token encoding');const b=Buffer.from(x,'base64url');if(b.toString('base64url')!==x)throw Error('token encoding');return b};
export function verifyIdentity(header,config,now=Math.floor(Date.now()/1000)){
 if(typeof header!=='string'||!header.startsWith('Bearer ')||header.length>8192||!config||typeof config.issuer!=='string'||typeof config.audience!=='string'||!uuid(config.organizationId)||!Array.isArray(config.keys)||!Number.isSafeInteger(now))throw Error('identity');
 const parts=header.slice(7).split('.');if(parts.length!==3)throw Error('token');
 const [a,b,c]=parts,h=JSON.parse(decode(a).toString('utf8')),p=JSON.parse(decode(b).toString('utf8'));
 if(h.alg!=='RS256'||h.typ!=='JWT'||typeof h.kid!=='string'||Object.keys(h).some(k=>!['alg','typ','kid'].includes(k)))throw Error('header');
 const keys=config.keys.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig');
 if(keys.length!==1)throw Error('key');
 const key=createPublicKey({key:keys[0],format:'jwk'});if(key.asymmetricKeyType!=='rsa'||key.asymmetricKeyDetails.modulusLength<2048||!verify('RSA-SHA256',Buffer.from(a+'.'+b),key,decode(c)))throw Error('signature');
 if(p.iss!==config.issuer||p.aud!==config.audience||!uuid(p.sub)||!Number.isSafeInteger(p.exp)||!Number.isSafeInteger(p.iat)||p.iat>now||p.exp<=now||p.exp-p.iat>900||p.exp<=p.iat||p.nbf!==undefined&&(!Number.isSafeInteger(p.nbf)||p.nbf>now))throw Error('claims');
 // Organization comes from trusted site configuration, not arbitrary token metadata.
 return {actorId:p.sub,organizationId:config.organizationId};
}
if(process.argv[2]==='--stdin'){try{const v=JSON.parse(readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(verifyIdentity(v.header,v.config)))}catch{process.exitCode=1}}
