import {classifyFcm, orderMessage, targetProject} from "./fcm-contract.mjs";

const reply = (status: number, value: unknown = {}) =>
  new Response(JSON.stringify(value), {status, headers: {"content-type": "application/json", "cache-control": "no-store"}});
const bytes = (s: string) => new TextEncoder().encode(s);
const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(s)));
async function matches(given: string, expected: string) {
  if (!given || !expected) return false;
  const a = await digest(given), b = await digest(expected);
  let diff = 0; for (let i = 0; i < a.length; ++i) diff |= a[i] ^ b[i];
  return diff === 0;
}
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const form = (fields: Record<string,string>) => new URLSearchParams(fields);
const deadline = () => AbortSignal.timeout(8000);
async function smallBody(req: Request): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const textDecoder = new TextDecoder();
  let size = 0, out = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return out + textDecoder.decode();
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return null; }
      out += textDecoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}

async function accessToken(): Promise<string> {
  const service = JSON.parse(Deno.env.get("BOOTIK_FCM_SERVICE_ACCOUNT_JSON") || "{}");
  if (service.type !== "service_account" || service.project_id !== targetProject ||
      typeof service.client_email !== "string" || !service.client_email.endsWith("@" + targetProject + ".iam.gserviceaccount.com") ||
      typeof service.private_key !== "string") throw new Error("FCM_NOT_CONFIGURED");
  const pem = service.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const aud = "https://oauth2.googleapis.com/token";
  const unsigned = b64url(bytes(JSON.stringify({alg:"RS256",typ:"JWT"}))) + "." +
    b64url(bytes(JSON.stringify({iss:service.client_email,scope:"https://www.googleapis.com/auth/firebase.messaging",aud,iat:now,exp:now+300})));
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,bytes(unsigned)));
  const r = await fetch(aud,{method:"POST",body:form({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+b64url(sig)}),signal:deadline()});
  if (!r.ok) throw new Error("FCM_AUTH_FAILED");
  const body = await r.json();
  if (typeof body.access_token !== "string" || !body.access_token) throw new Error("FCM_AUTH_FAILED");
  return body.access_token;
}

async function rpc(method: string, payload: unknown) {
  const endpoint = Deno.env.get("SUPABASE_URL");
  const role = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!endpoint || !role) throw new Error("DB_NOT_CONFIGURED");
  const r = await fetch(new URL("/rest/v1/rpc/"+method,endpoint), {
    method:"POST",headers:{apikey:role,authorization:"Bearer "+role,"content-type":"application/json"},
    body:JSON.stringify(payload),signal:deadline()
  });
  if (!r.ok) throw new Error("DB_RPC_FAILED");
  return r.json();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405);
  if (Deno.env.get("BOOTIK_ORDER_PUSH_ENABLED") !== "true") return reply(503,{error:"PUSH_DISABLED"});
  try {
    const route = new URL(req.url).searchParams.get("action");
    if (route === "register") {
      const auth = req.headers.get("x-bootik-session") || "";
      if (!/^[A-Za-z0-9_-]{30,128}$/.test(auth)) return reply(401);
      const body = await smallBody(req);
      if (body === null) return reply(413);
      let token; try { token = JSON.parse(body)?.token; } catch { return reply(400); }
      if (typeof token !== "string" || token.length < 20 || token.length > 4096 || !/^[A-Za-z0-9_:-]+$/.test(token)) return reply(400);
      const hash = [...await digest(auth)].map(x=>x.toString(16).padStart(2,"0")).join("");
      const ok = await rpc("bootik_order_push_register",{p_hash:hash,p_token:token});
      return ok === true ? reply(200,{registered:true}) : reply(403);
    }
    if (route !== "dispatch" && route !== "verify") return reply(404);
    if (!await matches(req.headers.get("x-bootik-push-cron") || "", Deno.env.get("BOOTIK_PUSH_CRON_SECRET") || "")) return reply(401);
    if (route === "verify") {
      const body = await smallBody(req);
      if (body === null) return reply(413);
      let token; try { token = JSON.parse(body)?.token; } catch { return reply(400); }
      if (typeof token !== "string" || token.length < 20 || token.length > 4096 || !/^[A-Za-z0-9_:-]+$/.test(token)) return reply(400);
      const oauth = await accessToken();
      const validation = {...orderMessage(token, "bootik-order-validate-only"), validate_only: true};
      const res = await fetch("https://fcm.googleapis.com/v1/projects/"+targetProject+"/messages:send",{
        method:"POST",headers:{authorization:"Bearer "+oauth,"content-type":"application/json"},
        body:JSON.stringify(validation),signal:deadline()
      });
      return res.ok ? reply(200,{validated:true,delivery:false}) : reply(502,{error:"FCM_VALIDATION_REFUSED"});
    }
    if (Deno.env.get("BOOTIK_ORDER_PUSH_DISPATCH_ENABLED") !== "true") return reply(503,{error:"DISPATCH_DISABLED"});
    // Obtain authorization before claiming events; bad server configuration must not consume attempts.
    const oauth = await accessToken();
    const deliveries = await rpc("bootik_order_push_claim",{});
    const counts: Record<string, number> = {ok:0,retry:0,unregistered:0,permanent:0};
    for (const delivery of deliveries) {
      let status = "retry";
      try {
        const out = await fetch("https://fcm.googleapis.com/v1/projects/"+targetProject+"/messages:send",{
          method:"POST",headers:{authorization:"Bearer "+oauth,"content-type":"application/json"},
          body:JSON.stringify(orderMessage(delivery.token,delivery.id)),signal:deadline()
        });
        const response = out.ok ? null : await out.json().catch(()=>null);
        status = classifyFcm(out.status,response?.error?.details);
      } catch { /* lease and bounded retries handle temporary transport errors */ }
      await rpc("bootik_order_push_finish",{p_id:delivery.id,p_lease:delivery.lease,p_status:status,p_token:delivery.token});
      counts[status]++;
    }
    return reply(200,counts);
  } catch {
    // Never return or log credential, token, OAuth response, recipient or payload.
    return reply(503,{error:"PUSH_UNAVAILABLE"});
  }
});
