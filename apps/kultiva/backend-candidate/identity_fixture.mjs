// CI only; generate ephemeral RSA keys and signed claims, never ship these as a production issuer.
import {generateKeyPairSync,sign} from 'node:crypto';
const [org,admin,field]=process.argv.slice(2),{publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const key={...publicKey.export({format:'jwk'}),kid:'fixture-1',alg:'RS256',use:'sig'},config={issuer:'https://identity.fixture.invalid',audience:'agricolte-isolated',organizationId:org,keys:[key]};
const now=Math.floor(Date.now()/1000);
const token=(sub,extra={},head={})=>{const a=Buffer.from(JSON.stringify({alg:'RS256',typ:'JWT',kid:key.kid,...head})).toString('base64url'),b=Buffer.from(JSON.stringify({iss:config.issuer,aud:config.audience,sub,iat:now,exp:now+300,...extra})).toString('base64url');return a+'.'+b+'.'+sign('RSA-SHA256',Buffer.from(a+'.'+b),privateKey).toString('base64url')};
console.log(JSON.stringify({config,admin:token(admin),field:token(field),expired:token(admin,{iat:now-600,exp:now-1}),wrongAudience:token(admin,{aud:'other'}),unknownKey:token(admin,{}, {kid:'wrong'}),wrongIssuer:token(admin,{iss:'https://wrong.invalid'}),tampered:token(admin).split('.').map((p,i)=>i===2?(p[0]==='A'?'B':'A')+p.slice(1):p).join('.'),forgedRole:token(field,{role:'administrator',org:'other'})}));
