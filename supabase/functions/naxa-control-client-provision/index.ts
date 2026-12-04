import {createClientProvisionHandler} from './handler.mjs';
const previousApps=(Deno.env.get('NAXA_CONTROL_CLIENT_APPS')??'naxa-services')
 .split(',').map(code=>code.trim()).filter(code=>code==='naxa-services');
const nativeApps=(Deno.env.get('NAXA_CONTROL_NATIVE_CLIENT_APPS')??'')
 .split(',').map(code=>code.trim());
const grilladAlias=Deno.env.get('NAXA_CONTROL_GRILLAD_ALIAS')==='true';
Deno.serve(createClientProvisionHandler({
 url:Deno.env.get('SUPABASE_URL'),
 anon:Deno.env.get('SUPABASE_ANON_KEY'),
 service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
 enabledApps:[...previousApps,...nativeApps.filter(code=>code==='bootik'||code==='zipple'||(code==='grillad'&&grilladAlias))],
 bootikConfig:{origin:Deno.env.get('BOOTIK_PROVISION_ORIGIN'),token:Deno.env.get('BOOTIK_FAMILY_PROVISION_TOKEN')},
 grilladAlias,
}));
