import {createPasswordHandler} from './handler.mjs';
const config={url:Deno.env.get('SUPABASE_URL'),anon:Deno.env.get('SUPABASE_ANON_KEY'),service:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')};
const stable=createPasswordHandler(config);
const origin=Deno.env.get('NAXA_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN')??'';
const enabled=Deno.env.get('NAXA_CONTROL_SCOPED_STAFF_PREVIEW')==='true'&&/^https:\/\/[a-f0-9]{6,64}\.naxa-control\.pages\.dev$/.test(origin);
const candidate=enabled?createPasswordHandler({...config,scopedStaffCandidate:true,origins:[origin]}):null;
// Origin routes the browser preview, not an authorization boundary; the handler
// still requires the real administrator, national scope and server preflight.
Deno.serve(req=>candidate&&req.headers.get('origin')===origin?candidate(req):stable(req));
