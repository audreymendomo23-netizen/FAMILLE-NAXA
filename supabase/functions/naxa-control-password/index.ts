import {createPasswordPreviewRouter} from './handler.mjs';
const config={url:Deno.env.get('SUPABASE_URL'),anon:Deno.env.get('SUPABASE_ANON_KEY'),service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')};
Deno.serve(createPasswordPreviewRouter(config,{
 enabled:Deno.env.get('NAXA_CONTROL_SCOPED_STAFF_PREVIEW')==='true',
 origin:Deno.env.get('NAXA_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN')??''
}));
