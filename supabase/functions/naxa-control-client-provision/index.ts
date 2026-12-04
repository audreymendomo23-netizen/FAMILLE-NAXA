import {createClientProvisionHandler} from './handler.mjs';
Deno.serve(createClientProvisionHandler({
 url:Deno.env.get('SUPABASE_URL'),
 anon:Deno.env.get('SUPABASE_ANON_KEY'),
 service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
 enabledApps:(Deno.env.get('NAXA_CONTROL_CLIENT_APPS')??'naxa-services').split(',').map(code=>code.trim()).filter(code=>code==='naxa-services'),
 bootikConfig:{origin:Deno.env.get('BOOTIK_PROVISION_ORIGIN'),token:Deno.env.get('BOOTIK_FAMILY_PROVISION_TOKEN')},
 grilladAlias:Deno.env.get('NAXA_CONTROL_GRILLAD_ALIAS')==='true',
}));
