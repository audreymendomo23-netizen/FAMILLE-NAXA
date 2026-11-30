// Offline configuration contract; never logs values or calls a provider.
const project="idupfjbkwjcavyisxteo", firebaseProject="loyable-5a66e", sender="389109647265", firebaseApp="1:389109647265:android:fb43e02c37dcf0f3042de0";
const expectedAuth="https://"+project+".supabase.co/functions/v1/loyable-auth";
const present=v=>typeof v==="string"&&v.trim().length>0;
const validSecret=v=>present(v)&&v.length>=32&&!/\s/.test(v);
const validHttps=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash&&!u.search}catch{return false}};
const publicKey=v=>{if(!present(v))return false;if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(v))return true;try{const parts=v.split(".");if(parts.length!==3)return false;const p=JSON.parse(atob(parts[1].replace(/-/g,"+").replace(/_/g,"/")));return p.role==="anon"&&p.ref===project}catch{return false}};
export function auditConfig({edge={},pages={},build={},github={}}={}){
 const checks=[];const check=(scope,name,value,valid)=>checks.push({scope,name,status:!present(value)?"missing":valid(value)?"valid_format":"invalid"});
 check("edge","SUPABASE_URL",edge.SUPABASE_URL,v=>v==="https://"+project+".supabase.co");
 check("pages","LOYABLE_AUTH_URL",pages.LOYABLE_AUTH_URL,v=>v===expectedAuth);
 check("pages","LOYABLE_PUBLIC_KEY",pages.LOYABLE_PUBLIC_KEY,publicKey);
 check("edge","LOYABLE_MARKET_AI_GATEWAY_SECRET",edge.LOYABLE_MARKET_AI_GATEWAY_SECRET,validSecret);
 check("pages","LOYABLE_MARKET_AI_GATEWAY_SECRET",pages.LOYABLE_MARKET_AI_GATEWAY_SECRET,validSecret);
 const a=edge.LOYABLE_MARKET_AI_GATEWAY_SECRET,b=pages.LOYABLE_MARKET_AI_GATEWAY_SECRET;
 checks.push({scope:"cross",name:"gateway_secret_match",status:!present(a)||!present(b)?"missing":validSecret(a)&&validSecret(b)&&a===b?"valid_format":"invalid"});
 check("pages","LOYABLE_MARKET_AI_TURNSTILE_SECRET",pages.LOYABLE_MARKET_AI_TURNSTILE_SECRET,v=>v.length>=20&&!/\s/.test(v));
 check("build","VITE_LOYABLE_MARKET_AI_TURNSTILE_SITE_KEY",build.VITE_LOYABLE_MARKET_AI_TURNSTILE_SITE_KEY,v=>v.length>=10&&!/\s/.test(v));
 check("build","VITE_LOYABLE_MARKETPLACE_URL",build.VITE_LOYABLE_MARKETPLACE_URL,validHttps);
 check("edge","LOYABLE_GEMINI_ENABLED",edge.LOYABLE_GEMINI_ENABLED,v=>v==="true"||v==="false");
 if(edge.LOYABLE_GEMINI_ENABLED==="true")check("edge","LOYABLE_GEMINI_API_KEY",edge.LOYABLE_GEMINI_API_KEY,v=>v.length>=20&&!/\s/.test(v));
 else checks.push({scope:"edge",name:"Gemini_live_activation",status:"not_verified"});
 check("github","LOYABLE_FIREBASE_PROJECT",github.LOYABLE_FIREBASE_PROJECT,v=>v===firebaseProject);
 check("github","LOYABLE_FIREBASE_SENDER",github.LOYABLE_FIREBASE_SENDER,v=>v===sender);
 check("github","LOYABLE_FIREBASE_APP_ID",github.LOYABLE_FIREBASE_APP_ID,v=>v===firebaseApp);
 check("github","LOYABLE_FIREBASE_API_KEY",github.LOYABLE_FIREBASE_API_KEY,v=>/^AIza[A-Za-z0-9_-]{30,}$/.test(v));
 return {checks,format_passed:checks.every(x=>x.status==="valid_format"),live_verified:false};
}
