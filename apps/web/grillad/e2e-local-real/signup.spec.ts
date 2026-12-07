import {scopedLocalTransport} from './local-transport';
import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const browserEndpoint='https://grillad-local-ci.supabase.co/functions/v1/grillad',local='http://127.0.0.1:4182/functions/v1/grillad';
const key=process.env.GRILLAD_LOCAL_ANON!,dbPort=process.env.GRILLAD_LOCAL_DB_PORT??'';
test('@signup NAXA-only provisioning denies public signup without creating accounts',async({browser,request})=>{
 expect(process.env.GRILLAD_CI_LOCAL).toBe('1');expect(/^\d{1,5}$/.test(dbPort)).toBe(true);
 const q=(sql:string)=>execFileSync('psql',['-X','-A','-t','-v','ON_ERROR_STOP=1','-c',sql],{env:{...process.env,PGHOST:'127.0.0.1',PGPORT:dbPort,PGUSER:'postgres',PGPASSWORD:'postgres',PGDATABASE:'postgres'}}).toString().trim();
 const counts=()=>q("select (select count(*) from auth.users),(select count(*) from grillad_private.signup_trials)");
 const before=counts(),ctx=await browser.newContext({serviceWorkers:'block'}),forwarding=scopedLocalTransport();
 try{
 await ctx.route(browserEndpoint,forwarding.handle);const page=await ctx.newPage();await page.goto('/');
 await expect(page.getByRole('button',{name:'Se connecter',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Créer mon compte',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Première connexion avec invitation'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Mot de passe oublié'})).toBeVisible();
 for(const action of ['signup_internal','naxa_exchange']){
  const r=await request.post(local,{headers:{apikey:key},data:{action,username:'ci_disabled',password:'Fixture!123',name:'CI',phone:'+237699000099',organization:'CI',site_name:'CI',terms:'grillad-2026-11-28-v1',installation:randomUUID(),platform:'web'}});
  expect(r.status()).toBe(403);expect(await r.json()).toEqual({error:'CENTRAL_PROVISION_REQUIRED'});
 }
 expect(counts()).toBe(before);
 }finally{try{await forwarding.drain()}finally{await ctx.close()}}
});
