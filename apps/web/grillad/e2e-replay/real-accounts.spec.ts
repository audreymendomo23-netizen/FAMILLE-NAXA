import {scopedLocalTransport} from '../e2e-local-real/local-transport';
import {test,expect} from '@playwright/test';
import type {Page,BrowserContext} from '@playwright/test';
import {readFileSync} from 'node:fs';
const isolated=process.env.GRILLAD_REPLAY_LOCAL==='1';
const localEndpoint='http://127.0.0.1:4182/functions/v1/grillad';
const localBrowserEndpoint='https://grillad-local-ci.supabase.co/functions/v1/grillad';
const hostedEndpoint='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-replay';
if(isolated&&(process.env.GRILLAD_CI_LOCAL!=='1'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||process.env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127'||!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]{4,5}$/.test(process.env.GRILLAD_LOCAL_API??'')||!process.env.RUNNER_TEMP||!process.env.GRILLAD_LOCAL_ANON))throw Error('LOCAL_ONLY');
const endpoint=isolated?localBrowserEndpoint:hostedEndpoint;
const transport=isolated?localEndpoint:hostedEndpoint;
const key=(isolated?process.env.GRILLAD_LOCAL_ANON:process.env.GRILLAD_HOSTED_REPLAY_PUBLIC_KEY)!;
type Fixture={id:string,phone:string,password:string};
const fixtures:Record<string,Fixture>|undefined=isolated?JSON.parse(readFileSync(process.env.RUNNER_TEMP+'/grillad-real-accounts.json','utf8')):undefined;
type Session={user_id:string,access:string,sites:{org:string,site:string,role:string}[],renewal_only?:boolean};
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
async function login(page:Page,role:'OWNER'|'SELLER'):Promise<Session>{
 const fixture=fixtures?.[role.toLowerCase()];
 const identifier=isolated?fixture?.phone:process.env['GRILLAD_HOSTED_REPLAY_'+role+'_IDENTIFIER'],password=isolated?fixture?.password:process.env['GRILLAD_HOSTED_REPLAY_'+role+'_PASSWORD'];
 if(!identifier||!password||(!isolated&&!/^gr-[0-9a-f]{20}$/i.test(identifier)))throw Error('BLOCKED: authorized Replay accounts missing');
 await page.goto('/');
 await page.getByLabel('Identifiant ou téléphone').fill(identifier);
 await page.getByLabel('Mot de passe',{exact:true}).fill(password);
 const response=page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST'&&r.request().postDataJSON()?.action==='login');
 await page.getByRole('button',{name:'Se connecter'}).click();
 const res=await response;
 expect(res.status(),'Replay login HTTP status').toBe(200);
 const session=(await res.json()).result as Session;
 expect(Boolean(session?.access&&session?.user_id&&session?.sites?.length&&!session.renewal_only),'active GRILLAD test workspace').toBe(true);
 if(isolated)expect(Boolean(fixture?.id&&session.user_id===fixture.id&&session.sites.every(site=>site.org==='d2000000-0000-0000-0000-000000000001')),'isolated fixture identity and organization').toBe(true);
 return session;
}
async function call(ctx:BrowserContext,s:Session,body:object){
 return ctx.request.post(transport,{headers:{apikey:key,Authorization:'Bearer '+s.access},data:body,maxRedirects:0,timeout:20000});
}
async function logout(ctx:BrowserContext,s:Session){
 const r=await call(ctx,s,{action:'logout'});
 expect(r.status(),'Replay logout').toBe(200);
}
test('Replay real Auth — owner and seller browser logins, permitted snapshot and cross-site denial',async({browser})=>{
 const oc=await browser.newContext(isolated?{serviceWorkers:'block'}:{}),sc=await browser.newContext(isolated?{serviceWorkers:'block'}:{});let owner:Session|undefined,seller:Session|undefined;
 const forwarding=[scopedLocalTransport(),scopedLocalTransport()];
 try{
  if(isolated){await oc.route(endpoint,forwarding[0].handle);await sc.route(endpoint,forwarding[1].handle);}
  const op=await oc.newPage(),sp=await sc.newPage();
  owner=await login(op,'OWNER');seller=await login(sp,'SELLER');
  expect(owner.user_id!==seller.user_id,'distinct actual identities').toBe(true);
  const a=seller.sites.find(s=>s.role==='seller');
  expect(Boolean(a),'seller scoped workspace').toBe(true);
  const allowed=owner.sites.find(s=>s.role==='owner'&&s.org===a!.org&&s.site===a!.site);
  const denied=owner.sites.find(s=>s.role==='owner'&&s.org===a!.org&&s.site!==a!.site&&!seller!.sites.some(t=>t.org===s.org&&t.site===s.site));
  expect(Boolean(allowed&&denied),'two authorized fixture sites and restricted seller').toBe(true);
  await expect(op.getByText('CA net')).toBeVisible();
  await expect(sp.getByRole('button',{name:'Déconnexion'})).toBeEnabled();
  await expect(op.getByRole('button',{name:'Déconnexion'})).toBeEnabled();
  for(const [ctx,s,site] of [[oc,owner,allowed],[sc,seller,a]] as const){
   const res=await call(ctx,s,{action:'snapshot',org:site!.org,site:site!.site,from:day,to:day});
   expect(res.status(),'allowed snapshot').toBe(200);
   const x=(await res.json()).result;
   expect(Boolean(x&&Array.isArray(x.items)),'persisted server snapshot').toBe(true);
   if(s===seller)expect(x.finance===null,'seller finance concealed').toBe(true);
  }
  const refused=await call(sc,seller,{action:'snapshot',org:denied!.org,site:denied!.site,from:day,to:day});
  expect(refused.status(),'cross-site refusal').toBe(403);
 }finally{
  try{if(seller)await logout(sc,seller);}finally{try{if(owner)await logout(oc,owner);}finally{try{if(isolated)await Promise.all(forwarding.map(f=>f.drain()));}finally{await Promise.all([oc.close(),sc.close()]);}}}
 }
});
