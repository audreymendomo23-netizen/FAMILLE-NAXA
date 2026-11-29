// Actual browser + HTTPS cookie bridge + actual GoTrue/PostgreSQL, disposable CI only.
import assert from "node:assert/strict";
import {createServer} from "node:https";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";
import {handleBrowserSession} from "../../../../apps/web/loyable/src/session-bridge.mjs";
export async function launchRealBrowserJourney({handler,anonKey,identifier,password,ownerIdentifier,ownerPassword}){
 const root=resolve("apps/web/loyable/dist");
 const mime={".js":"text/javascript",".css":"text/css",".html":"text/html; charset=utf-8",".jpg":"image/jpeg",".webmanifest":"application/manifest+json",".png":"image/png"};
 const server=createServer({key:await readFile(process.env.LOYABLE_TEST_TLS_KEY),cert:await readFile(process.env.LOYABLE_TEST_TLS_CERT)},async(req,res)=>{
  try{
   const origin="https://127.0.0.1:4443",url=new URL(req.url,origin);
   if(url.pathname.startsWith("/session/")){
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error("body");chunks.push(chunk)}
    const response=await handleBrowserSession(new Request(url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks)}),{endpoint:"https://auth.local.test/loyable-auth",publicKey:anonKey,fetcher:(endpoint,init)=>handler(new Request(endpoint,init))});
    res.statusCode=response.status;for(const [k,v] of response.headers)if(k!=="set-cookie")res.setHeader(k,v);
    const cookie=response.headers.getSetCookie();if(cookie.length)res.setHeader("Set-Cookie",cookie);res.end(Buffer.from(await response.arrayBuffer()));return;
   }
   const path=resolve(root,"."+ (url.pathname==="/"?"/index.html":url.pathname));if(!path.startsWith(root+sep))throw Error("path");
   res.setHeader("Content-Type",mime[extname(path)]??"application/octet-stream");res.end(await readFile(path));
  }catch{res.statusCode=404;res.end("Not found")}
 });
 await new Promise((ok,fail)=>{server.once("error",fail);server.listen(4443,"127.0.0.1",ok)});
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block",viewport:{width:390,height:844}});
  const page=await context.newPage();await page.goto("https://127.0.0.1:4443/");
  await page.getByLabel("Identifiant LOYABLE").fill(identifier);await page.getByLabel("Mot de passe",{exact:true}).fill(password);
  await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Se connecter",exact:true}).click();
  await page.getByRole("heading",{name:"Sécurise ton compte"}).waitFor();
  const newPassword="Browser-Only!"+crypto.randomUUID();
  await page.getByLabel("Mot de passe temporaire / actuel").fill(password);await page.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill(newPassword);await page.getByLabel("Confirmer le nouveau mot de passe").fill(newPassword);
  await page.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();
  await page.getByRole("button",{name:"Lire les documents"}).click();await page.getByText("Synthetic fixture terms").waitFor();
  for(const c of await page.getByRole("checkbox").all())await c.check();
  await page.getByRole("button",{name:"Continuer",exact:true}).click();await page.getByRole("heading",{name:"Découvrir LOYABLE"}).waitFor();
  await page.getByRole("button",{name:"Continuer",exact:true}).click();await page.getByRole("heading",{name:"Prise en main"}).waitFor();await page.getByRole("button",{name:"Continuer",exact:true}).click();await page.getByRole("heading",{name:"Espace gestionnaire"}).waitFor();
  const sessionCookies=(await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-"));assert.equal(sessionCookies.length,4);assert.ok(sessionCookies.every(c=>c.httpOnly&&c.secure&&c.sameSite==="Strict"));
  assert.ok(await page.evaluate(()=>!document.cookie.includes("__Host-ly-")&&!Object.keys(localStorage).some(k=>/token|password|refresh/i.test(k))));
  await page.reload();await page.getByRole("heading",{name:"Espace gestionnaire"}).waitFor();
  const logoutResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/logout"&&r.request().method()==="POST");await page.getByRole("button",{name:"Se déconnecter"}).click();assert.equal((await logoutResponse).status(),200);await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();assert.equal((await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-")).length,0);
  await page.reload();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();assert.equal((await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-")).length,0);
  await page.getByLabel("Identifiant LOYABLE").fill(ownerIdentifier);await page.getByLabel("Mot de passe",{exact:true}).fill(ownerPassword);await page.getByRole("button",{name:"Se connecter",exact:true}).click();
  await page.getByRole("heading",{name:"Espace bailleur"}).waitFor();
  await page.getByRole("button",{name:"Consulter mon abonnement",exact:true}).click();
  await page.getByText("Chambres en gestion : 3",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Préparer le renouvellement",exact:true}).click();
  await page.getByText("Aucun paiement n’a été confirmé.",{exact:true}).waitFor();
  await page.getByLabel("Référence du paiement",{exact:true}).fill("BROWSERFIXTURE01");
  await page.getByLabel("Numéro du payeur",{exact:true}).fill("699000002");
  const douala=new Date(Date.now()+3600000).toISOString().slice(0,16);
  await page.getByLabel("Date et heure du paiement (Douala)",{exact:true}).fill(douala);
  const declaration=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/billing_declare_credit");
  await page.getByRole("button",{name:"Déclarer le paiement",exact:true}).click();
  const declared=await declaration;assert.equal(declared.status(),200);assert.deepEqual(await declared.json(),{status:"pending"});
  await page.getByText("Aucun paiement n’a été confirmé.",{exact:true}).waitFor();
  console.log("LOYABLE_N2_BROWSER_PENDING_PASS: server quote and payer declaration without independent credit remain pending");
  await page.getByLabel("Nom du collaborateur").fill("Browser fixture concierge");await page.getByLabel("Profil",{exact:true}).selectOption("concierge");await page.getByLabel("Fixture site",{exact:true}).check();
  await page.getByRole("button",{name:"Créer le compte",exact:true}).click();
  await page.getByRole("heading",{name:"Identifiant et mot de passe temporaire"}).waitFor();
  const oneTime=await page.locator('section[aria-label="Gestion des comptes"] [role="status"]').innerText();
  const newLogin=oneTime.match(/LY-[A-Z0-9]{12}/)?.[0];assert.ok(newLogin);
  await page.getByRole("button",{name:"Masquer définitivement"}).click();assert.equal(await page.getByText(oneTime,{exact:true}).count(),0);
  const applicant=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});const other=await applicant.newPage();await other.goto("https://127.0.0.1:4443/");
  await other.getByRole("button",{name:"Mot de passe oublié ?"}).click();await other.getByLabel("Identifiant LOYABLE").fill(newLogin);
  await other.getByRole("button",{name:"Envoyer la demande"}).click();await other.getByRole("status").filter({hasText:"responsable"}).waitFor();await applicant.close();
  await page.getByRole("button",{name:"Afficher les demandes"}).click();await page.getByRole("button",{name:"Browser fixture concierge — "+newLogin}).click();
  await page.getByLabel("Contrôle d’identité effectué (10 caractères minimum)").fill("Identity checked in fixture");
  await page.getByRole("button",{name:"Réinitialiser le compte"}).click();await page.getByRole("heading",{name:"Identifiant et mot de passe temporaire"}).waitFor();
  await page.getByRole("button",{name:"Masquer définitivement"}).click();
  await page.getByRole("button",{name:"Afficher les demandes"}).click();await page.getByText("Aucune demande",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Se déconnecter"}).click();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();
  console.log("LOYABLE_OWNER_ACCOUNTS_BROWSER_PASS: authorized site selection, provisioning, one-time credential display and recovery list");
  console.log("LOYABLE_REAL_CHROMIUM_PASS: HTTPS cookie bridge, GoTrue login, temporary password, separate consent, discovery, role, restore, logout");
 }finally{await browser?.close();await new Promise(ok=>server.close(ok))}
}
