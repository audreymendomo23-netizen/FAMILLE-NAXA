import assert from "node:assert/strict";
const base = "https://idupfjbkwjcavyisxteo.supabase.co";
const key = process.env.SECURITY_QA_PUBLISHABLE_KEY || "";
assert.match(key, /^sb_publishable_[A-Za-z0-9_-]+$/, "A real publishable key is required");
assert.ok(!key.includes("fixture"), "Fixture key prohibited");
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cases = ["A","B"].map(id=>({id,email:process.env["SECURITY_QA_EMAIL_"+id]||"",password:process.env["SECURITY_QA_PASSWORD_"+id]||"",site:process.env["SECURITY_QA_SITE_"+id]||"",org:process.env["SECURITY_QA_ORG_"+id]||""}));
for (const c of cases) {
  assert.ok(c.email && c.password, "Dedicated QA credentials required");
  assert.match(c.site, uuid);
  assert.match(c.org, uuid);
}
assert.notEqual(cases[0].email.toLowerCase(),cases[1].email.toLowerCase());
assert.notEqual(cases[0].org,cases[1].org);
assert.notEqual(cases[0].site,cases[1].site);
const safeFetch = (path,options={})=>fetch(base+path,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000),headers:{apikey:key,"Content-Type":"application/json",...options.headers}});
async function login(c) {
  const r=await safeFetch("/auth/v1/token?grant_type=password",{method:"POST",body:JSON.stringify({email:c.email,password:c.password})});
  assert.ok(r.ok,"QA login HTTP "+r.status);
  const v=await r.json();
  assert.ok(typeof v.access_token==="string"&&uuid.test(v.user?.id||""),"Invalid QA session");
  return {token:v.access_token,id:v.user.id};
}
async function read(s,resource,params) {
  const r=await safeFetch("/rest/v1/"+resource+"?"+new URLSearchParams(params),{headers:{Authorization:"Bearer "+s.token}});
  assert.ok(r.ok,"QA read HTTP "+r.status+" "+resource);
  const v=await r.json();
  assert.ok(Array.isArray(v),"Expected row array");
  return v;
}
async function logout(s) {
  const r=await safeFetch("/auth/v1/logout?scope=local",{method:"POST",headers:{Authorization:"Bearer "+s.token}});
  assert.ok(r.ok,"QA logout HTTP "+r.status);
}
const sessions=[];
try {
  const anon=await safeFetch("/rest/v1/sec_sites?select=id&limit=1");
  assert.ok([401,403].includes(anon.status),"Anonymous SECURITY read was not explicitly denied: "+anon.status);
  for (const c of cases) sessions.push(await login(c));
  assert.notEqual(sessions[0].id,sessions[1].id);
  for (let i=0;i<cases.length;i++) {
    const c=cases[i],other=cases[1-i],s=sessions[i];
    const sites=await read(s,"sec_sites",{select:"id,organization_id",limit:"100"});
    assert.ok(sites.some(x=>x.id===c.site&&x.organization_id===c.org),"Own site not visible");
    assert.ok(sites.every(x=>x.organization_id===c.org&&x.id===c.site),"QA account exceeds declared site scope");
    const organizations=await read(s,"sec_organizations",{select:"id",limit:"100"});
    assert.ok(organizations.length===1&&organizations[0].id===c.org,"Unexpected organization scope");
    for (const resource of ["sec_devices","sec_incidents","sec_work_orders"]) {
      const outside=await read(s,resource,{select:"id",organization_id:"eq."+other.org,site_id:"eq."+other.site,limit:"1"});
      assert.equal(outside.length,0,"Cross-organization read: "+resource);
    }
    const otherSite=await read(s,"sec_sites",{select:"id",id:"eq."+other.site,limit:"1"});
    assert.equal(otherSite.length,0,"Cross-site read");
    console.log("PASS dedicated QA account "+c.id+": own site and organization, cross-scope denied");
  }
} finally {
  const results=await Promise.allSettled(sessions.map(logout));
  assert.ok(results.every(x=>x.status==="fulfilled"),"QA session revocation not confirmed");
}
console.log("PASS remote Auth + read isolation; no hosted UI, mutation or physical certification.");
