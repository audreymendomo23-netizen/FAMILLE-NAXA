// O08c only: real hosted replacement on a separate, explicitly designated empty test owner.
// Never run against the existing FREE audit account or a customer. No privileged keys, mocks, raw credentials or traces.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
const base=process.env.LOYABLE_CANDIDATE_ORIGIN??"",revision=process.env.LOYABLE_CANDIDATE_REVISION??"";
const fixture=process.env.LOYABLE_O08C_LOGIN??"",password=process.env.LOYABLE_O08C_PASSWORD??"",member=process.env.LOYABLE_O08C_MEMBER_ID??"",org=process.env.LOYABLE_O08C_ORG_ID??"";
const siteName="NAXA TEST O08C",existingMember="e55cca70-3ff1-4cdd-bca3-dfa92edc4222",existingOrg="daf9c0db-9cfb-4061-bca2-68de96c97fec";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const check=(value)=>assert.ok(value);
const evidence=[];const pass=name=>{evidence.push({name,status:"pass"});console.log("PASS "+name)};
let browser,ownerContext,page,verified=false,siteId,phase="",stage="preflight",cleanupAllowed=false,created=new Map(),allowedEnd=null;
const names=["NAXA TEST O08C A","NAXA TEST O08C B","NAXA TEST O08C REPLACEMENT"],denialName="NAXA TEST O08C QUOTA DENIAL";
const api=(pg,action,body={})=>pg.evaluate(async({action,body})=>{const r=await fetch("/session/"+action,{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,action,app_code:"loyable"})});return {status:r.status,value:await r.json().catch(()=>null)}},{action,body});
const property=(pg,operation,input={})=>api(pg,"property_workspace",{operation,input});
const rows=async()=>{const r=await api(page,"tenant_list");check(r.status===200&&Array.isArray(r.value?.memberships));const x=r.value.memberships;check(x.every(m=>m.site_name===siteName&&created.has(m.login_id)&&["pending","active","ended"].includes(m.state)));return x};
const occupied=x=>x.filter(m=>["pending","active"].includes(m.state));
const nav=async name=>{const l=page.locator(".ok-nav").getByRole("link",{name,exact:true,includeHidden:true});if(!await l.isVisible())await page.locator(".vp-mobile-more").click();await l.click();check(await l.getAttribute("aria-current")==="page")};
const login=async(pg,id,pw,role)=>{stage=role+" login identifier field";await pg.getByLabel("Identifiant LOYABLE").fill(id);stage=role+" login password field";await pg.getByLabel("Mot de passe",{exact:true}).fill(pw);if(role==="tenant"){const box=pg.getByRole("checkbox");if(await box.count())await box.check()}stage=role+" login submit";const response=pg.waitForResponse(r=>r.url()===base+"/session/login"&&r.request().method()==="POST");await pg.getByRole("button",{name:"Se connecter",exact:true}).click();stage=role+" login response";const reply=await response;stage=role+" login HTTP "+reply.status();check(reply.status()===200);const data=await reply.json();stage=role+" login role and token boundary";check(data.account?.role_code===role&&!Object.hasOwn(data,"access_token")&&!Object.hasOwn(data,"refresh_token"));return data};

const ownerPanel=()=>page.getByRole("region",{name:"Accès locataires",exact:true});
const verifyQuotaUI=async(used)=>{
 const panel=ownerPanel();
 await panel.getByRole("button",{name:"Afficher les rattachements",exact:true}).click();
 const quota=panel.getByRole("status").filter({hasText:"Locataires utilisés (FREE)"});
 await quota.getByText(used+"/2",{exact:true}).waitFor();
 const create=panel.getByRole("button",{name:"Créer un compte personnel",exact:true});
 await panel.getByLabel("Site autorisé",{exact:true}).selectOption(siteId);
 await panel.getByLabel("Nom du locataire",{exact:true}).fill(denialName);
 await page.waitForFunction(({expected})=>{const p=document.querySelector('section[aria-label="Accès locataires"]');const b=[...(p?.querySelectorAll("button")??[])].find(x=>x.textContent.trim()==="Créer un compte personnel");return !!b&&b.disabled===expected},{expected:used===2});
 check((await create.isDisabled())===(used===2));
 if(used===2)await panel.getByText("Vous avez atteint la limite de deux locataires autorisés par votre offre FREE.",{exact:true}).waitFor();
 else check(await panel.getByText("Vous avez atteint la limite de deux locataires autorisés par votre offre FREE.",{exact:true}).count()===0);
 // No submission: the name is only a probe of the button's entitlement state.
 await panel.getByLabel("Nom du locataire",{exact:true}).fill("");
};
const make=async(name)=>{
 phase=name;
 const panel=page.getByRole("region",{name:"Accès locataires"});
 await panel.getByLabel("Site autorisé",{exact:true}).selectOption(siteId);await panel.getByLabel("Nom du locataire",{exact:true}).fill(name);
 const pending=page.waitForResponse(r=>r.url()===base+"/session/tenant_create"&&r.request().method()==="POST");
 await panel.getByRole("button",{name:"Créer un compte personnel",exact:true}).click();
 const response=await pending;phase="";check(response.status()===200);const issued=await response.json();
 check(/^LY-[A-Z0-9]{12}$/.test(issued.login_id??"")&&typeof issued.temporary_password==="string"&&issued.temporary_password.length>=10&&issued.require_password_change===true&&!created.has(issued.login_id));
 created.set(issued.login_id,{name,access:issued});
 const receipt=panel.getByRole("status").filter({has:page.getByRole("heading",{name:"Identifiant et mot de passe temporaire",exact:true})});await receipt.waitFor();check(await receipt.locator("code").textContent()===issued.temporary_password);check(await receipt.getByText(issued.login_id,{exact:true}).isVisible());await receipt.getByRole("button",{name:"Masquer définitivement",exact:true}).click();await receipt.waitFor({state:"hidden"});check(await panel.locator("code").count()===0);
 const fresh=await rows(),row=fresh.find(x=>x.login_id===issued.login_id);check(row?.state==="pending"&&row.display_name===null&&uuid.test(row.id));created.get(issued.login_id).id=row.id;return issued;
};
const endMembership=async(row,viaUI=false)=>{
 check(created.get(row.login_id)?.id===row.id&&["pending","active"].includes(row.state));allowedEnd=row.id;
 try{
  if(viaUI){
   const panel=page.getByRole("region",{name:"Accès locataires"});const list=panel.getByRole("button",{name:"Afficher les rattachements",exact:true});if(await list.isVisible())await list.click();
   const item=panel.getByTestId("membership-"+row.id),label=row.state==="pending"?"Annuler l’invitation":"Terminer le rattachement";await item.getByRole("button",{name:label,exact:true}).click();const response=page.waitForResponse(r=>r.url()===base+"/session/tenant_membership_end"&&r.request().method()==="POST");await item.getByRole("button",{name:label,exact:true}).last().click();check((await response).status()===200);await item.getByText("Terminé",{exact:true}).waitFor();
  }else{const r=await api(page,"tenant_membership_end",{membership_id:row.id});check(r.status===200)}
 }finally{allowedEnd=null}
 const after=await rows();check(after.some(x=>x.id===row.id&&x.state==="ended"&&x.display_name===null));return after;
};
async function tenantJourney(access,acceptId=null){
 const ctx=await browser.newContext({viewport:{width:390,height:844},locale:"fr-FR",serviceWorkers:"block"});
 let tenantVerified=false;const newPassword="O08c!"+crypto.randomUUID();
 try{
  await ctx.route("**/*",async route=>{const req=route.request(),u=new URL(req.url());if(["GET","HEAD","OPTIONS"].includes(req.method()))return route.continue();if(req.method()!=="POST"||u.origin!==base||!u.pathname.startsWith("/session/"))return route.abort();let q;try{q=req.postDataJSON()}catch{return route.abort()}const action=u.pathname.split("/").pop();if(q?.app_code!=="loyable"||q.action!==action)return route.abort();if(action==="refresh")return route.continue();if(action==="login"&&!tenantVerified&&q.identifier===access.login_id)return route.continue();if(!tenantVerified)return route.abort();if(["refresh","logout","tenant_memberships"].includes(action))return route.continue();if(action==="change_password"&&q.current_password===access.temporary_password&&q.new_password===newPassword)return route.continue();if(action==="complete_onboarding_step"&&["discovery","tour"].includes(q.step))return route.continue();if(action==="tenant_membership_accept"&&acceptId&&q.membership_id===acceptId)return route.continue();return route.abort()});
  const pg=await ctx.newPage();pg.setDefaultTimeout(15000);await pg.goto(base+"/locataire",{waitUntil:"domcontentloaded"});const data=await login(pg,access.login_id,access.temporary_password,"tenant");check(data.require_password_change===true&&data.account.organization_id!==org);tenantVerified=true;await pg.getByRole("heading",{name:"Sécurise ton compte"}).waitFor();
  await pg.getByLabel("Mot de passe temporaire / actuel").fill(access.temporary_password);await pg.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill(newPassword);await pg.getByLabel("Confirmer le nouveau mot de passe").fill(newPassword);await pg.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();await pg.getByRole("heading",{name:"Découvrir LOYABLE"}).waitFor();await pg.getByRole("button",{name:"Continuer",exact:true}).click();await pg.getByRole("heading",{name:"Prise en main"}).waitFor();await pg.getByRole("button",{name:"Continuer",exact:true}).click();await pg.getByRole("heading",{name:"Espace locataire"}).waitFor();
  const own=await api(pg,"tenant_memberships");check(own.status===200&&Array.isArray(own.value?.memberships)&&own.value.memberships.length===1);
  if(acceptId){check(own.value.memberships[0].id===acceptId&&own.value.memberships[0].state==="pending");const panel=pg.getByRole("region",{name:"Mes rattachements"});const show=panel.getByRole("button",{name:"Afficher les rattachements",exact:true});if(await show.isVisible())await show.click();const item=panel.getByTestId("membership-"+acceptId);await item.getByRole("button",{name:"Accepter",exact:true}).click();await item.getByText("Actif",{exact:true}).waitFor();const after=await api(pg,"tenant_memberships");check(after.status===200&&after.value.memberships.some(x=>x.id===acceptId&&x.state==="active"))}
  else check(own.value.memberships[0].state==="ended");
  const out=await api(pg,"logout");check(out.status===200);const denied=await api(pg,"tenant_memberships");check([401,403].includes(denied.status));
 }finally{await ctx.close()}
}
try{
 check(base==="https://0fa8c179.loyable-r0g.pages.dev"&&revision==="bc830f8054a6f410678a1ca1642a4a1b55fead79");
 check(/^LY-[A-Z0-9]{4,12}$/.test(fixture)&&password.length>=10&&uuid.test(member)&&uuid.test(org)&&member!==existingMember&&org!==existingOrg);
 browser=await chromium.launch({headless:true});ownerContext=await browser.newContext({viewport:{width:1440,height:900},locale:"fr-FR",serviceWorkers:"block"});page=await ownerContext.newPage();page.setDefaultTimeout(15000);
 await ownerContext.route("**/*",async route=>{const req=route.request(),u=new URL(req.url());if(["GET","HEAD","OPTIONS"].includes(req.method()))return route.continue();if(req.method()!=="POST"||u.origin!==base||!u.pathname.startsWith("/session/"))return route.abort();let q;try{q=req.postDataJSON()}catch{return route.abort()}const action=u.pathname.split("/").pop();if(q?.app_code!=="loyable"||q.action!==action)return route.abort();if(action==="refresh")return route.continue();if(action==="login"&&!verified&&q.identifier===fixture)return route.continue();if(!verified)return route.abort();if(["refresh","logout","billing_status","tenant_list","landlord_qr_status"].includes(action))return route.continue();if(cleanupAllowed&&action==="billing_enable_free"&&phase==="activate")return route.continue();if(cleanupAllowed&&action==="tenant_create"&&q.site_id===siteId&&q.display_name===phase&&[...names,denialName].includes(phase))return route.continue();if(cleanupAllowed&&action==="tenant_membership_end"&&allowedEnd&&q.membership_id===allowedEnd)return route.continue();if(action==="property_workspace"){if(["list","owner_profile_get","architecture_status","architecture_members","supervision_tasks","n6_owner_decision_history","n6_owner_insights","n5_listing_list","n5_maintenance_inbox"].includes(q.operation))return route.continue();if(cleanupAllowed&&phase==="site"&&q.operation==="architecture_site_create"&&q.input?.name===siteName)return route.continue()}return route.abort()});
 stage="exact dedicated owner login";await page.goto(base+"/",{waitUntil:"domcontentloaded"});const data=await login(page,fixture,password,"owner");stage="owner member scope";check(data.account.member_id===member);stage="owner organization scope";check(data.account.organization_id===org);stage="owner password changed";check(data.require_password_change===false);verified=true;stage="owner shell after login";await page.locator(".vp-profile-trigger").waitFor();stage="owner French selector";await page.getByRole("button",{name:"Français",exact:true}).click();
 stage="empty dedicated fixture preflight";const portfolio=await property(page,"list"),billing=await api(page,"billing_status"),memberships=await api(page,"tenant_list");check(portfolio.status===200&&portfolio.value?.ok===true&&billing.status===200&&billing.value?.active!==true&&memberships.status===200&&Array.isArray(memberships.value?.memberships)&&memberships.value.memberships.length===0);const p=portfolio.value.data;check(Array.isArray(p.sites)&&p.sites.length<=1&&p.sites.every(s=>s.name===siteName)&&Array.isArray(p.units)&&p.units.length===0&&Array.isArray(p.leases)&&p.leases.length===0&&Array.isArray(p.dues)&&p.dues.length===0);cleanupAllowed=true;pass("empty dedicated owner fixture verified");
 stage="FREE activation";if(!billing.value.free_active){phase="activate";check((await api(page,"billing_enable_free")).status===200);phase=""}const status=await api(page,"billing_status");check(status.status===200&&status.value?.free_active===true&&status.value?.active!==true);
 stage="site scope";if(!p.sites.length){phase="site";await nav("Patrimoine");const panel=page.getByRole("region",{name:"Gestion immobilière",exact:true});await panel.getByLabel("Nom du site",{exact:true}).fill(siteName);await panel.getByRole("button",{name:"Créer le site",exact:true}).click();await panel.getByText("Site enregistré",{exact:true}).waitFor();phase=""}
 const afterSite=await property(page,"list");check(afterSite.status===200&&afterSite.value?.data?.sites?.length===1&&afterSite.value.data.sites[0].name===siteName&&afterSite.value.data.units.length===0);siteId=afterSite.value.data.sites[0].id;check(uuid.test(siteId));await nav("Locataires");
 stage="create two pending tenants";const first=await make(names[0]),second=await make(names[1]);const full=await rows();check(occupied(full).length===2);await verifyQuotaUI(2);pass("two pending invitations, one-time credentials, and UI quota 2/2");
 stage="third tenant denial";phase=denialName;const denied=await api(page,"tenant_create",{display_name:denialName,site_id:siteId});phase="";check([401,403,409].includes(denied.status));const unchanged=await rows();check(occupied(unchanged).length===2&&unchanged.every(x=>full.some(y=>y.id===x.id)));pass("third tenant denied");
 stage="cancel first invitation";const firstRow=full.find(x=>x.login_id===first.login_id);const freed=await endMembership(firstRow,true);check(occupied(freed).length===1);await verifyQuotaUI(1);pass("real cancellation releases quota and re-enables UI creation");
 stage="old personal account still usable";await tenantJourney(first);pass("old personal account login and ended membership preserved");
 stage="replacement";const replacement=await make(names[2]);const restored=await rows();check(occupied(restored).length===2&&restored.find(x=>x.login_id===replacement.login_id)?.state==="pending");await verifyQuotaUI(2);pass("new replacement credentials and UI quota restored to 2/2");
 stage="replacement tenant login and acceptance";await tenantJourney(replacement,created.get(replacement.login_id).id);const final=await rows();check(final.find(x=>x.login_id===replacement.login_id)?.state==="active"&&occupied(final).length===2);pass("replacement login, password, onboarding and active membership");
 stage="cleanup scoped memberships";for(const row of occupied(await rows()))await endMembership(row);check(occupied(await rows()).length===0);pass("synthetic quota returned to zero; personal accounts retained");
 stage="owner logout";check((await api(page,"logout")).status===200);check([401,403].includes((await api(page,"tenant_list")).status));pass("owner logout");console.log("LOYABLE_HOSTED_O08C_REPLACEMENT_PASS");
}catch{console.error("LOYABLE_HOSTED_O08C_STOP "+stage);evidence.push({name:stage,status:"fail"});process.exitCode=1}
finally{if(page&&cleanupAllowed&&created.size&&process.exitCode===1){try{const r=await rows();for(const row of occupied(r)){if(!created.get(row.login_id)?.id)throw Error("unverified membership");await endMembership(row)}check(occupied(await rows()).length===0);pass("failure cleanup of known synthetic memberships")}catch{evidence.push({name:"manual review of isolated fixture required",status:"fail"});process.exitCode=1}}if(ownerContext)await ownerContext.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});await mkdir("loyable-o08c-evidence",{recursive:true});await writeFile("loyable-o08c-evidence/report.json",JSON.stringify({revision,qualification_revision:process.env.GITHUB_SHA??null,checks:evidence,scope:"separate synthetic fixture only, no credentials or account identifiers"},null,2))}
