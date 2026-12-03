import {createPasswordHandler} from './handler.mjs';
Deno.serve(createPasswordHandler({url:Deno.env.get('SUPABASE_URL'),anon:Deno.env.get('SUPABASE_ANON_KEY'),service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}));
