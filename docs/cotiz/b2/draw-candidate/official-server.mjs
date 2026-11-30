// Explicit operator-only HTTPS startup. No auto-deploy, no embedded secrets.
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {PgDraw} from './pg-store.mjs';
import {startMobile} from './server.mjs';
import {officialReleaseDigest,verifyOfficialRelease} from './official-release.mjs';
const env=process.env,required=k=>{if(!env[k])throw Error('Missing required configuration: '+k);return env[k]};
if(env.COTIZ_DRAW_OFFICIAL_ENABLED!=='true')throw Error('OFFICIAL_DRAW_DISABLED');
const origin=required('COTIZ_DRAW_ORIGIN'),apiUrl=required('COTIZ_DRAW_API_ORIGIN'),dbUrl=required('COTIZ_DRAW_DATABASE_URL');
const u=new URL(apiUrl),d=new URL(dbUrl);if(u.protocol!=='https:'||u.origin!==apiUrl||!['postgresql:','postgres:'].includes(d.protocol))throw Error('INVALID_OFFICIAL_ENDPOINT');
const [timestampTrust,reviewerPublicKey,reviewJson,cert,key,dbCa]=await Promise.all(['COTIZ_DRAW_TSA_CA_FILE','COTIZ_DRAW_REVIEWER_KEY_FILE','COTIZ_DRAW_REVIEW_FILE','COTIZ_DRAW_TLS_CERT_FILE','COTIZ_DRAW_TLS_KEY_FILE','COTIZ_DRAW_DATABASE_CA_FILE'].map(k=>readFile(required(k),'utf8')));
const officialRelease={origin,reviewerPublicKey,review:JSON.parse(reviewJson)};
verifyOfficialRelease(officialRelease,await officialReleaseDigest(),timestampTrust,Date.now());
const pool=new pg.Pool({connectionString:dbUrl,ssl:{ca:dbCa,rejectUnauthorized:true},max:5});
try{
 const draw=new PgDraw(pool,{apiUrl,hostedApiOrigin:apiUrl,anonKey:required('COTIZ_DRAW_ANON_KEY'),timestampTrust,officialRelease});
 const listener=await startMobile(draw,{tls:{origin,cert,key,port:Number(required('COTIZ_DRAW_PORT'))}});
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,async()=>{await listener.close();await pool.end();process.exit(0)});
 console.log('COTIZ DRAW configured HTTPS listener active');
}catch(e){await pool.end();throw e}
