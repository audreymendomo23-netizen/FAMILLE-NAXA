// Actual browser + HTTPS cookie bridge + actual GoTrue/PostgreSQL, disposable CI only.
import assert from "node:assert/strict";
import {createServer} from "node:https";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";
import {handleBrowserSession} from "../../../../apps/web/loyable/src/session-bridge.mjs";
export async function launchRealBrowserJourney({handler,anonKey,identifier,password,ownerIdentifier,ownerPassword,activateTenantFixture,propertyFixture,arcFixture,n5Fixture,matrixAccounts}){
 const root=resolve("apps/web/loyable/dist");
 const mime={".js":"text/javascript",".css":"text/css",".html":"text/html; charset=utf-8",".jpg":"image/jpeg",".webmanifest":"application/manifest+json",".png":"image/png"};
 const server=createServer({key:await readFile(process.env.LOYABLE_TEST_TLS_KEY),cert:await readFile(process.env.LOYABLE_TEST_TLS_CERT)},async(req,res)=>{
  try{
   const origin="https://127.0.0.1:4443",url=new URL(req.url,origin);
   if(url.pathname==="/__matrix"&&matrixAccounts){res.setHeader("Content-Type","text/html; charset=utf-8");res.end("<!doctype html><title>Isolated LOYABLE qualification</title>");return;}
   if(url.pathname.startsWith("/session/")){
    const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>3*1024*1024)throw Error("body");chunks.push(chunk)}
    const response=await handleBrowserSession(new Request(url,{method:req.method,headers:{...req.headers,"cf-connecting-ip":"192.0.2.42"},...(["GET","HEAD"].includes(req.method)?{}:{body:Buffer.concat(chunks)})}),{marketAiSecret:"local-ci-only-market-gateway-secret-2026",endpoint:"https://auth.local.test/loyable-auth",publicKey:anonKey,fetcher:(endpoint,init)=>handler(new Request(endpoint,init))});
    res.statusCode=response.status;for(const [k,v] of response.headers)if(k!=="set-cookie")res.setHeader(k,v);
    const cookie=response.headers.getSetCookie();if(cookie.length)res.setHeader("Set-Cookie",cookie);res.end(Buffer.from(await response.arrayBuffer()));return;
   }
   const path=resolve(root,"."+ (["/","/locataire","/parrainage","/marketplace"].includes(url.pathname)?"/index.html":url.pathname));if(!path.startsWith(root+sep))throw Error("path");
   res.setHeader("Content-Type",mime[extname(path)]??"application/octet-stream");res.end(await readFile(path));
  }catch{res.statusCode=404;res.end("Not found")}
 });
 await new Promise((ok,fail)=>{server.once("error",fail);server.listen(4443,"127.0.0.1",ok)});
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  if(matrixAccounts){const {qualifyBrowserInteractionMatrix}=await import("./browser-interaction-matrix.mjs");await qualifyBrowserInteractionMatrix({browser,origin:"https://127.0.0.1:4443",accounts:matrixAccounts});return;}

  if(n5Fixture){
   const ctx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});try{
    const pg=await ctx.newPage();await pg.goto("https://127.0.0.1:4443/");
    await pg.getByLabel("Identifiant LOYABLE").fill(n5Fixture.login);await pg.getByLabel("Mot de passe",{exact:true}).fill(n5Fixture.password);await pg.getByRole("button",{name:"Se connecter",exact:true}).click();
    const panel=pg.getByRole("region",{name:"Mes dossiers locatifs",exact:true});await panel.waitFor();
    await panel.getByRole("button",{name:"Actualiser mes dossiers"}).click();await panel.getByLabel("Dossier concerné").selectOption(n5Fixture.lease);
    await panel.getByRole("button",{name:"Voir les signalements"}).click();await panel.getByText("Fixture API",{exact:true}).waitFor();
    await panel.getByLabel("Titre du signalement").fill("Panne fixture navigateur");await panel.getByLabel("Détails du signalement").fill("Diagnostic synthétique navigateur");
    await panel.getByRole("button",{name:"Envoyer le signalement"}).click();await panel.getByText("Panne fixture navigateur",{exact:true}).waitFor();
   }finally{await ctx.close()}

   console.log("LOYABLE_N5_TENANT_CHROMIUM_PASS");
   const pubCtx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});try{
    const pg=await pubCtx.newPage();await pg.goto("https://127.0.0.1:4443/");
    const entry=pg.locator(".owner-login-links a[href=\"/marketplace\"]");await entry.waitFor();await entry.click();await pg.locator(".market-root").waitFor();assert.equal(new URL(pg.url()).pathname,"/marketplace");
    await pg.goto("https://127.0.0.1:4443/marketplace");const market=pg.locator(".market-root");await market.waitFor();assert.equal(await pg.getByLabel("Identifiant LOYABLE").count(),0);await market.getByLabel("Mot-clé").fill("N5 public fixture");await market.getByRole("button",{name:"Rechercher",exact:true}).click();const card=market.getByRole("button",{name:/N5 public fixture/});await card.waitFor();await card.click();await market.locator("#annonce").getByRole("heading",{name:"N5 public fixture",exact:true}).waitFor();const direct=pg.url();assert.ok(direct.includes("annonce="));await pg.reload();await market.locator("#annonce").getByRole("heading",{name:"N5 public fixture",exact:true}).waitFor();await market.getByRole("link",{name:"Partager sur WhatsApp"}).waitFor();assert.ok((await market.getByRole("link",{name:"Partager sur WhatsApp"}).getAttribute("href")).includes(encodeURIComponent(direct)));await market.getByRole("button",{name:"Retour aux annonces"}).click();await market.getByLabel("Mot-clé").fill("aucun-resultat-cap24-unique");await market.getByRole("button",{name:"Rechercher",exact:true}).click();await market.getByText("Aucun logement correspondant pour le moment.").waitFor();assert.equal(await market.locator(".market-card").count(),0);console.log("LOYABLE_CAP24_PUBLIC_ROUTE_CHROMIUM_PASS");
    const launcher=market.getByRole("button",{name:"Trouvez plus facilement ici"});
    await launcher.click();const chat=market.getByRole("region",{name:"Assistant immobilier",exact:true});await chat.waitFor();
    const field=chat.getByRole("textbox",{name:"Votre message"}),send=chat.getByRole("button",{name:"Envoyer",exact:true});
    const quotaResponse=()=>pg.waitForResponse(r=>new URL(r.url()).pathname==="/session/n6_market_ai"&&r.request().method()==="POST");
    await field.fill("studio à Douala, quartier Akwa, moins de 25000");const firstQuota=quotaResponse();await send.click();const firstReply=await firstQuota;assert.equal(firstReply.status(),200);assert.equal((await firstReply.json()).data.remaining,19);
    await chat.getByText("N5 public fixture",{exact:true}).waitFor();assert.equal(await chat.getByText("Messages restants : 19",{exact:true}).count(),0);
    await chat.locator("article").filter({hasText:"N5 public fixture"}).getByRole("button",{name:"Consulter l’annonce"}).click();await market.locator("#annonce").getByRole("heading",{name:"N5 public fixture",exact:true}).waitFor();
    await launcher.click();await pg.waitForTimeout(2100);await field.fill("budget 1");const secondQuota=quotaResponse();await send.click();const secondReply=await secondQuota;assert.equal(secondReply.status(),200);assert.equal((await secondReply.json()).data.remaining,18);assert.equal(await chat.getByText("Messages restants : 18",{exact:true}).count(),0);await chat.getByText("Aucune correspondance trouvée",{exact:false}).waitFor();
    await pg.keyboard.press("Escape");await chat.waitFor({state:"detached"});assert.equal(await chat.count(),0);assert.equal(await launcher.getAttribute("aria-expanded"),"false");assert.equal(await launcher.evaluate(el=>document.activeElement===el),true);
    await pg.setViewportSize({width:390,height:844});await launcher.click();const box=await chat.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=391&&box.y>=0);await pg.keyboard.press("Escape");
    console.log("LOYABLE_CAP36_MARKET_CHAT_CHROMIUM_PASS");
   }finally{await pubCtx.close()}
   for(const [login,labels] of [[n5Fixture.ownerLogin,["Marketplace immobilière","Mes annonces immobilières","Recherche de prestataires","Centre de maintenance","Missions prestataires","Messagerie de mission","Vidéosurveillance NAXA SECURITY"]],[n5Fixture.publisherLogin,["Marketplace immobilière","Publications assistées"]]]){
    const cx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block",viewport:{width:390,height:844}});try{
     const pg=await cx.newPage();await pg.goto("https://127.0.0.1:4443/");
     await pg.getByLabel("Identifiant LOYABLE").fill(login);await pg.getByLabel("Mot de passe",{exact:true}).fill(n5Fixture.password);await pg.getByRole("button",{name:"Se connecter",exact:true}).click();
     const hub=pg.getByRole("region",{name:"Services immobiliers",exact:true});
     for(const label of labels){
      if(login===n5Fixture.ownerLogin){const route=["Marketplace immobilière","Mes annonces immobilières"].includes(label)?"loyable-listings":["Centre de maintenance","Missions prestataires"].includes(label)?"loyable-maintenance":"loyable-services";await pg.locator(`.ok-nav a[href="#${route}"]`).click();}await hub.waitFor();
      await hub.getByRole("button",{name:label,exact:true}).click();
      const page=hub.locator(".b5-page").filter({has:pg.getByRole("heading",{name:label,exact:true})});await page.getByRole("heading",{name:label,exact:true}).waitFor();
      const response=pg.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().method()==="POST");
      await page.getByRole("button",{name:"Rechercher / actualiser"}).click();assert.equal((await response).status(),200,label);
      await page.getByRole("button",{name:"Rechercher / actualiser"}).waitFor({state:"visible"});
      if(label==="Mes annonces immobilières"){await page.getByText("N5 public fixture",{exact:false}).waitFor();await page.getByRole("button",{name:"Liste",exact:true}).click();}
      if(label==="Publications assistées")await page.getByText("N5 assisted fixture",{exact:false}).waitFor();
      if(label==="Centre de maintenance")await page.getByText("Fixture API",{exact:false}).waitFor();
      assert.equal(await page.getByText("Service indisponible ou accès refusé.",{exact:false}).count(),0,label);
      // Actual business forms and HTTP acknowledgments, not simulated UI.
      async function action(name,fields,expected,record){
       if(record){await page.locator(".b5-record").filter({hasText:record}).getByRole("button",{name:"Sélectionner",exact:true}).click()}
       await page.getByRole("button",{name,exact:true}).click();
       const form=page.locator("form");for(const [key,value] of Object.entries(fields)){await form.getByLabel(key,{exact:true}).fill(value)}
       const submit=form.getByRole("button",{name,exact:true});if(await submit.isEnabled())throw Error("confirmation bypass "+name);
       await form.getByLabel("Je confirme cette action",{exact:true}).check();
       const ack=pg.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().method()==="POST");
        await submit.click();const acknowledged=await ack;assert.equal(acknowledged.status(),200,name);const result=await acknowledged.json();assert.equal(result.ok,true,name);assert.equal(result.data?.state,expected,name);
        const localized={draft:"Brouillon",published:"Publiée",withdrawn:"Retirée",under_review:"En cours de validation",pending_verification:"En attente de vérification",revoked:"Accès retiré"}[expected];assert.ok(localized,"Missing expected French state "+expected);
        await page.getByRole("status").filter({hasText:localized}).waitFor();await page.getByRole("button",{name:"Rechercher / actualiser"}).waitFor();
      }
      if(label==="Mes annonces immobilières"){
       await action("Créer un brouillon",{"Référence du logement":n5Fixture.vacant,"Titre":"B5 UI fixture","Description publique":"Description synthétique recette UI","Ville":"Douala","Quartier / zone approximative":"Akwa","Type de bien":"studio","Loyer (FCFA)":"22000"},"draft");
       await page.getByText("B5 UI fixture",{exact:false}).waitFor();
       await action("Publier",{},"published","B5 UI fixture");
       await action("Retirer",{"Motif / précisions":"Retrait de la recette"},"withdrawn","B5 UI fixture");
      }
      if(label==="Publications assistées"){
       await action("Créer un dossier",{"Titre":"B5 assisted UI fixture","Description publique":"Description synthétique publication","Ville":"Douala","Quartier / zone approximative":"Akwa","Durée (jours)":"7","Loyer (FCFA)":"21000","Type de bien":"studio"},"draft");
       await page.getByText("B5 assisted UI fixture",{exact:false}).waitFor();
       await action("Soumettre à validation",{},"under_review","B5 assisted UI fixture");
       await action("Retirer",{"Motif / précisions":"Retrait de la recette"},"withdrawn","B5 assisted UI fixture");
      }
      if(label==="Vidéosurveillance NAXA SECURITY"){
       const camera=crypto.randomUUID();await action("Associer une caméra",{"Référence site":n5Fixture.site,"Référence caméra NAXA SECURITY":camera},"pending_verification");
       await page.getByText(camera,{exact:false}).waitFor();
       await action("Révoquer l’association",{"Motif / précisions":"Révocation de la recette"},"revoked",camera);
      }

     }
    }finally{await cx.close()}
   }
   console.log("LOYABLE_N5_ALL_PAGES_CHROMIUM_PASS: public, tenant, owner and publisher actual navigation and server reads");

  }
  if(arcFixture){
   for(const [role,expected] of [["manager","Espace responsable"],["associate","Espace associé — lecture seule"]]){
    const ctx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});try{
     const pg=await ctx.newPage();await pg.goto("https://127.0.0.1:4443/");
     await pg.getByLabel("Identifiant LOYABLE").fill(arcFixture[role].login);await pg.getByLabel("Mot de passe",{exact:true}).fill(arcFixture[role].pw);await pg.getByRole("button",{name:"Se connecter",exact:true}).click();
     const panel=pg.getByRole("region",{name:expected,exact:true});await panel.waitFor();
     if(role==="manager"){await panel.getByText("ARC site — ARC qualification unit",{exact:true}).waitFor();await panel.getByRole("region",{name:"Gestion déléguée"}).waitFor();}
     else{await panel.getByText("Aucune opération de gestion autorisée.",{exact:true}).waitFor();await panel.getByRole("button",{name:"Télécharger le rapport CSV",exact:true}).waitFor();assert.equal(await panel.getByRole("button",{name:"Enregistrer",exact:true}).count(),0);assert.equal(await pg.getByRole("region",{name:"Gestion déléguée"}).count(),0);}
     assert.equal(await pg.getByRole("region",{name:"Architecture du patrimoine"}).count(),0);
    }finally{await ctx.close()}
   }
   console.log("LOYABLE_ARC_RES_ASC_REAL_CHROMIUM_PASS: scoped manager and read-only associate actual browser navigation");
  }
  const context=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block",viewport:{width:390,height:844}});
  await context.grantPermissions(["clipboard-read","clipboard-write"]);const page=await context.newPage();await page.goto("https://127.0.0.1:4443/");
  await page.getByLabel("Identifiant LOYABLE").fill(identifier);await page.getByLabel("Mot de passe",{exact:true}).fill(password);
  await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Se connecter",exact:true}).click();
  await page.getByRole("heading",{name:"Sécurise ton compte"}).waitFor();
  const newPassword="Browser-Only!"+crypto.randomUUID();
  await page.getByLabel("Mot de passe temporaire / actuel").fill(password);await page.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill(newPassword);await page.getByLabel("Confirmer le nouveau mot de passe").fill(newPassword);
  await page.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();
  await page.getByRole("heading",{name:"Découvrir LOYABLE"}).waitFor();assert.equal(await page.getByRole("button",{name:"Lire les documents"}).count(),0);
  const discoveryResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/complete_onboarding_step"&&r.request().method()==="POST");await page.getByRole("button",{name:"Continuer",exact:true}).click();const discovery=await discoveryResponse;assert.equal(discovery.status(),200,"discovery server acknowledgment");const discoveryBody=await discovery.json();assert.equal(discoveryBody.completed,true);assert.equal(discoveryBody.step,"discovery");await page.getByRole("heading",{name:"Prise en main"}).waitFor();const tourResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/complete_onboarding_step"&&r.request().method()==="POST"&&r.request().postDataJSON().step==="tour");await page.getByRole("button",{name:"Continuer",exact:true}).click();const tour=await tourResponse;assert.equal(tour.status(),200,"tour server acknowledgment");assert.deepEqual(await tour.json(),{completed:true,step:"tour"});await page.getByRole("heading",{name:"Espace responsable",level:2,exact:true}).waitFor();
  await page.getByRole("region",{name:"Espace responsable"}).waitFor();assert.equal(await page.getByRole("button",{name:"Ouvrir l’assistant immobilier",exact:true}).count(),0);assert.equal(await page.getByRole("region",{name:"Architecture du patrimoine"}).count(),0);
  const sessionCookies=(await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-"));assert.equal(sessionCookies.length,4);assert.ok(sessionCookies.every(c=>c.httpOnly&&c.secure&&c.sameSite==="Strict"));
  assert.ok(await page.evaluate(()=>!document.cookie.includes("__Host-ly-")&&!Object.keys(localStorage).some(k=>/token|password|refresh/i.test(k))));
  await page.reload();await page.getByRole("heading",{name:"Espace responsable",level:2,exact:true}).waitFor();
  const logoutResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/logout"&&r.request().method()==="POST");await page.getByRole("button",{name:"Se déconnecter"}).click();assert.equal((await logoutResponse).status(),200);await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();assert.equal((await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-")).length,0);
  await page.reload();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();assert.equal((await context.cookies()).filter(c=>c.name.startsWith("__Host-ly-")).length,0);
  await page.getByLabel("Identifiant LOYABLE").fill(ownerIdentifier);await page.getByLabel("Mot de passe",{exact:true}).fill(ownerPassword);await page.getByRole("button",{name:"Se connecter",exact:true}).click();
  await page.getByRole("heading",{name:"Espace bailleur"}).waitFor();
  await page.locator('.ok-nav a[href="#loyable-assistance"]').click();const ownerAssistant=page.getByRole("button",{name:"Ouvrir l’assistant immobilier",exact:true});await ownerAssistant.click();const assistantDialog=page.getByRole("dialog",{name:"Ouvrir l’assistant immobilier",exact:true});await assistantDialog.waitFor();await assistantDialog.getByRole("heading",{name:"Assistant immobilier",exact:true}).waitFor();await page.keyboard.press("Escape");await assistantDialog.waitFor({state:"hidden"});assert.equal(await ownerAssistant.count(),1);console.log("LOYABLE_CAP36_OWNER_FLOATING_BROWSER_PASS");
  await page.locator('.ok-nav a[href="#loyable-profile"]').click();await page.getByRole("button",{name:"Consulter mon abonnement",exact:true}).click();
  await page.getByText("Logements en gestion : 3",{exact:true}).waitFor();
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
  await activateTenantFixture();await page.locator('.ok-nav a[href="#loyable-collaborators"]').click();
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
  await page.locator('.ok-nav a[href="#loyable-profile"]').click();const billing=page.getByRole("region",{name:"Abonnement et parrainage"});
  await billing.getByRole("button",{name:"Consulter mon abonnement"}).click();
  await billing.getByRole("button",{name:"Mon code de parrainage",exact:true}).click();
  await billing.getByRole("img",{name:"QR de parrainage"}).waitFor();assert.match(await billing.getByRole("img",{name:"QR de parrainage"}).getAttribute("src"),/^data:image\/png;base64,/);
  await billing.getByRole("button",{name:"Copier le lien de parrainage"}).click();await billing.getByText("Lien copié",{exact:true}).waitFor();
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/^https:\/\/loyable\.naxa\.cm\/parrainage\?/);
  await context.setOffline(true);await billing.getByRole("button",{name:"Marquer comme lu"}).first().click();
  await billing.getByText(/Votre demande est enregistrée sur cet appareil\. Elle reste à transmettre\./).waitFor();
  assert.equal(await billing.getByText("Lu",{exact:true}).count(),0);
  await context.setOffline(false); // The online event or periodic retry must transmit without a user click.
  await billing.getByText("Lu",{exact:true}).first().waitFor();
  assert.equal(await billing.getByText(/Votre demande est enregistrée sur cet appareil\. Elle reste à transmettre\./).count(),0);
  console.log("LOYABLE_N3_OFFLINE_READ_PASS: persistent outbox, no false read, explicit retry, verified receipt");
  await billing.getByLabel("Mobile Money").selectOption("orange_money");
  const orangePromise=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/billing_create_intent");
  await billing.getByRole("button",{name:"Préparer le renouvellement"}).click();const orange=await orangePromise;assert.equal(orange.status(),200);assert.equal((await orange.json()).intent.channel,"orange_money");
  assert.equal(await billing.getByRole("button",{name:"Déclarer le paiement"}).isEnabled(),false);
  console.log("LOYABLE_BILLING_ACTIONS_PASS: reminder read, referral clipboard, Orange quote, invalid declaration disabled");
  console.log("LOYABLE_REFERRAL_SHARE_BROWSER_PASS: active server code rendered as QR");
  await page.locator('.ok-nav a[href="#loyable-tenants"]').click();const tenantPanel=page.getByRole("region",{name:"Accès locataires"});
  const landlordQr=tenantPanel.getByRole("region",{name:"QR de mon écosystème locataire"});const qrResponse=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/landlord_qr_generate");await landlordQr.getByRole("button",{name:"Générer mon QR bailleur"}).click();const qrResult=await qrResponse;assert.equal(qrResult.status(),200);const landlordCode=(await qrResult.json()).code;await landlordQr.getByRole("img",{name:"QR de mon écosystème locataire"}).waitFor();await landlordQr.getByRole("link",{name:"Télécharger le sticker (PNG)"}).waitFor();await landlordQr.getByRole("link",{name:"Télécharger le sticker (PDF)"}).waitFor();
  const download=page.waitForEvent("download");await landlordQr.getByRole("link",{name:"Télécharger le sticker (PNG)"}).click();assert.equal((await download).suggestedFilename(),"LOYABLE-sticker-bailleur.png");
  const qr=tenantPanel.getByRole("img",{name:"QR universel LOYABLE Locataire"});await qr.waitFor();const originalQr=await qr.getAttribute("src");assert.match(originalQr,/^data:image\/png;base64,/);
  await tenantPanel.getByLabel("Nom du locataire").fill("Browser fixture tenant");await tenantPanel.getByLabel("Site autorisé").selectOption({label:"Fixture site"});
  const createdPromise=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/tenant_create");
  await tenantPanel.getByRole("button",{name:"Créer un compte personnel"}).click();const created=await createdPromise;assert.equal(created.status(),200);const access=await created.json();assert.ok(!("entry_token" in access));
  await tenantPanel.getByText(access.login_id,{exact:true}).waitFor();assert.equal(await qr.getAttribute("src"),originalQr);await tenantPanel.getByRole("button",{name:"Masquer définitivement"}).click();
  const tenantContext=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});const tenantPage=await tenantContext.newPage();await tenantPage.goto("https://127.0.0.1:4443/locataire?b="+landlordCode);
  await tenantPage.getByLabel("Identifiant LOYABLE").fill(access.login_id);await tenantPage.getByLabel("Mot de passe",{exact:true}).fill(access.temporary_password);await tenantPage.getByRole("checkbox").check();
  await tenantPage.getByRole("button",{name:"Se connecter",exact:true}).click();await tenantPage.getByRole("heading",{name:"Sécurise ton compte"}).waitFor();
  const tenantPassword="Tenant-Browser!"+crypto.randomUUID();await tenantPage.getByLabel("Mot de passe temporaire / actuel").fill(access.temporary_password);
  await tenantPage.getByLabel("Nouveau mot de passe (10 caractères minimum)",{exact:true}).fill(tenantPassword);await tenantPage.getByLabel("Confirmer le nouveau mot de passe").fill(tenantPassword);
  await tenantPage.getByRole("button",{name:"Enregistrer le nouveau mot de passe"}).click();await tenantPage.getByRole("heading",{name:"Découvrir LOYABLE"}).waitFor();assert.equal(await tenantPage.getByRole("button",{name:"Lire les documents"}).count(),0);await tenantPage.getByRole("button",{name:"Continuer",exact:true}).click();await tenantPage.getByRole("heading",{name:"Prise en main"}).waitFor();await tenantPage.getByRole("button",{name:"Continuer",exact:true}).click();await tenantPage.getByRole("heading",{name:"Espace locataire"}).waitFor();
  const memberships=tenantPage.getByRole("region",{name:"Mes rattachements"});await memberships.getByText("Espace de ce bailleur",{exact:true}).waitFor();await memberships.getByRole("button",{name:"Accepter",exact:true}).click();await memberships.getByText("Fixture — Fixture site — Actif",{exact:true}).waitFor();
  await tenantPanel.getByRole("button",{name:"Afficher les rattachements"}).click();const row=tenantPanel.locator("article").filter({hasText:access.login_id});await row.getByText(access.login_id+" — Browser fixture tenant — Fixture site — Actif",{exact:true}).waitFor();await row.getByRole("button",{name:"Terminer le rattachement",exact:true}).click();await row.getByRole("button",{name:"Terminer le rattachement",exact:true}).last().click();await row.getByText(access.login_id+" — Fixture site — Terminé",{exact:true}).waitFor();
  await memberships.getByRole("button",{name:"Voir tous mes rattachements"}).click();await tenantPage.reload();await tenantPage.getByRole("heading",{name:"Espace locataire"}).waitFor();await memberships.getByText("Fixture — Fixture site — Terminé",{exact:true}).waitFor(); 
  await tenantPanel.getByLabel("Identifiant LOYABLE du locataire").fill(access.login_id);
  await tenantPanel.getByRole("button",{name:"Envoyer une invitation"}).click();await tenantPanel.getByText("Invitation enregistrée",{exact:true}).waitFor();
  await memberships.getByRole("button",{name:"Afficher les rattachements"}).click();await memberships.getByRole("button",{name:"Refuser",exact:true}).click();
  await memberships.getByText("Fixture — Fixture site — Refusé",{exact:true}).waitFor();
  const draft=tenantPage.getByRole("region",{name:"Brouillon privé"});
  await tenantContext.setOffline(true);
  await draft.getByLabel("Description du signalement").fill("Fixture privée — fuite");
  await draft.locator('input[type=file]').setInputFiles({name:"fixture.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4 synthetic fixture")});
  await draft.getByRole("button",{name:"Enregistrer sur cet appareil",exact:true}).click();
  await draft.getByText("Enregistré sur cet appareil — non transmis",{exact:true}).waitFor();
  await tenantContext.setOffline(false);await tenantPage.reload();
  await draft.getByLabel("Description du signalement").waitFor();
  await tenantPage.waitForFunction(()=>document.querySelector('section[aria-label="Brouillon privé"] textarea')?.value==="Fixture privée — fuite");
  await draft.getByText("fixture.pdf",{exact:true}).waitFor();
  const stored=await tenantPage.evaluate(async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open("loyable-private-draft-v1",1);r.onsuccess=()=>ok(r.result);r.onerror=no});try{return await new Promise((ok,no)=>{const q=db.transaction("records").objectStore("records").getAll();q.onsuccess=()=>ok(q.result.map(v=>({encrypted:v.encrypted instanceof ArrayBuffer,key:v instanceof CryptoKey,extractable:v instanceof CryptoKey?v.extractable:null,raw:JSON.stringify(v)})));q.onerror=no})}finally{db.close()}});
  assert.ok(stored.some(v=>v.encrypted)&&stored.some(v=>v.key&&!v.extractable)&&stored.every(v=>!v.raw.includes("Fixture privée")&&!v.raw.includes("fixture.pdf")));
  await draft.getByRole("button",{name:"Retirer la pièce jointe"}).click();
  await draft.getByRole("button",{name:"Enregistrer sur cet appareil",exact:true}).click();await draft.getByText("Enregistré sur cet appareil — non transmis",{exact:true}).waitFor();
  await draft.getByRole("button",{name:"Supprimer le brouillon"}).click();
  await tenantPage.waitForFunction(()=>document.querySelector('section[aria-label="Brouillon privé"] textarea')?.value==="");
  await tenantPage.reload();await draft.getByLabel("Description du signalement").waitFor();
  assert.equal(await draft.getByLabel("Description du signalement").inputValue(),"");
  console.log("LOYABLE_N3_PRIVATE_DRAFT_WEB_PASS: offline save, attachment, encrypted persistence, removal and delete");
  await tenantContext.close();
  await landlordQr.getByRole("button",{name:"Copier le lien",exact:true}).click();await page.waitForFunction(code=>navigator.clipboard.readText().then(t=>t.endsWith(code)),landlordCode);
  await landlordQr.getByRole("button",{name:"Renouveler le QR",exact:true}).click();await landlordQr.getByRole("button",{name:"Annuler",exact:true}).click();assert.equal(await landlordQr.getByText("https://loyable.naxa.cm/locataire?b="+landlordCode,{exact:true}).count(),1);
  await landlordQr.getByRole("button",{name:"Renouveler le QR",exact:true}).click();const rotatePromise=page.waitForResponse(r=>new URL(r.url()).pathname==="/session/landlord_qr_rotate");await landlordQr.getByRole("button",{name:"Renouveler le QR",exact:true}).last().click();const rotated=await rotatePromise;assert.equal(rotated.status(),200);const rotatedCode=(await rotated.json()).code;assert.notEqual(rotatedCode,landlordCode);
  await landlordQr.getByText("https://loyable.naxa.cm/locataire?b="+rotatedCode,{exact:true}).waitFor();
  await landlordQr.getByRole("button",{name:"Désactiver le QR",exact:true}).click();await landlordQr.getByRole("button",{name:"Désactiver le QR",exact:true}).last().click();await landlordQr.getByText("QR non généré ou désactivé",{exact:true}).waitFor();assert.equal(await landlordQr.getByRole("link",{name:"Télécharger le sticker (PDF)"}).count(),0);
  console.log("LOYABLE_QR_LIFECYCLE_AND_DECLINE_PASS: reinvite, decline, clipboard, cancel rotation, rotate, revoke");
  console.log("LOYABLE_TENANT_UNIVERSAL_BROWSER_PASS: public QR, personal sign-in, acceptance and ended relation preserve account");
  await page.getByRole("button",{name:"Se déconnecter"}).click();await page.getByRole("button",{name:"Se connecter",exact:true}).waitFor();
  if(propertyFixture){
   const pc=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block",viewport:{width:390,height:844}});
   const p=await pc.newPage();await p.goto("https://127.0.0.1:4443/");
   await p.getByLabel("Identifiant LOYABLE").fill(propertyFixture.login);await p.getByLabel("Mot de passe",{exact:true}).fill(propertyFixture.password);
   await p.getByRole("checkbox").check();await p.getByRole("button",{name:"Se connecter",exact:true}).click();
   await p.locator('.ok-nav a[href="#loyable-housing"]').click();const w=p.getByRole("region",{name:"Gestion immobilière"});await w.getByRole("button",{name:"Actualiser le patrimoine"}).click();
   await w.getByLabel("Site du logement").selectOption(propertyFixture.site);
   await w.getByLabel("Nom du logement",{exact:true}).fill("Studio E2E");await w.getByRole("button",{name:"Ajouter le logement"}).click();
   await w.locator("article").filter({hasText:/^Studio E2E$/}).waitFor();
   await w.getByRole("button",{name:"Baux",exact:true}).click();
   await w.getByLabel("Logement du bail").selectOption({label:"Studio E2E"});
   await w.getByLabel("Locataire du bail").selectOption(propertyFixture.membership);
   await w.getByLabel("Début du bail").fill("2026-12-01");await w.getByLabel("Fin du bail").fill("2027-11-30");await w.getByLabel("Loyer mensuel").fill("50000");
   await w.getByRole("button",{name:"Créer le bail"}).click();await w.getByText("Bail enregistré",{exact:true}).waitFor();
   await p.locator('.ok-nav a[href="#loyable-finance"]').click();await w.getByRole("button",{name:"Loyers",exact:true}).click();await w.getByLabel("Bail de l’échéance").selectOption({index:1});await w.getByLabel("Date d’échéance").fill("2026-12-05");
   await w.getByRole("button",{name:"Créer l’échéance"}).click();await w.getByText("Échéance enregistrée",{exact:true}).waitFor();
   await w.getByRole("button",{name:"Encaissements",exact:true}).click();await w.getByLabel("Échéance à régler").selectOption({index:1});await w.getByLabel("Montant reçu").fill("20000");await w.getByLabel("Référence d’encaissement").fill("BROWSER-RENT-01");
   await w.getByRole("checkbox",{name:"Je confirme avoir reçu le paiement"}).check();await w.getByRole("button",{name:"Confirmer l’encaissement"}).click();
   await w.getByText("Encaissement confirmé",{exact:true}).waitFor();await w.getByRole("button",{name:"Loyers",exact:true}).click();await w.getByText(/Solde : 30000 FCFA/).waitFor();
   await p.reload();await w.getByRole("button",{name:"Actualiser le patrimoine"}).click();await w.getByRole("button",{name:"Loyers",exact:true}).click();await w.getByText(/Solde : 30000 FCFA/).waitFor();
   await w.getByRole("button",{name:"Encaissements",exact:true}).click();
   const receipt=w.getByRole("region",{name:"Reçu de paiement"});
   await receipt.getByRole("button",{name:"Retrouver le reçu"}).click();await receipt.getByRole("img",{name:"Reçu de paiement"}).waitFor();
   for(const [label,ext] of [["Télécharger le reçu (PNG)","png"],["Télécharger le reçu (PDF)","pdf"]]){
    const pending=p.waitForEvent("download");await receipt.getByRole("button",{name:label}).click();const download=await pending;assert.match(download.suggestedFilename(),new RegExp("^LOYABLE_Recu_.*_RCP-[a-f0-9]{32}\\."+ext+"$"));const stream=await download.createReadStream();const parts=[];for await(const chunk of stream)parts.push(chunk);const bytes=Buffer.concat(parts);assert.ok(bytes.length>1000);assert.equal(ext==="png"?bytes.subarray(0,8).toString("hex"):bytes.subarray(0,5).toString(),ext==="png"?"89504e470d0a1a0a":"%PDF-");
   }
   const archive=await p.evaluate(async()=>{const r=await fetch("/session/property_workspace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app_code:"loyable",action:"property_workspace",operation:"list",input:{}})});return (await r.json()).data.payments[0].lookup_id});
   assert.match(archive,/^[a-f0-9-]{36}$/);
   await w.getByRole("button",{name:"Loyers",exact:true}).click();await w.getByLabel("Bail de l’échéance").selectOption({index:1});await w.getByLabel("Date d’échéance").fill("2026-09-05");await w.getByLabel("Montant des arriérés").fill("80000");await w.getByLabel("Justificatif / référence").fill("Registre signé avant migration LOYABLE");await w.getByRole("button",{name:"Reprendre les arriérés"}).click();await w.getByText(/Solde : 80000 FCFA/).waitFor();
   const r=await p.evaluate(async lookup=>{const q=await fetch("/session/property_receipt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app_code:"loyable",action:"property_receipt",lookup_id:lookup})});return (await q.json()).receipt},archive);assert.equal(r.remaining,30000);assert.equal(r.arrears,0);
   await w.getByLabel("Date d’échéance").fill("2026-12-01");await w.getByLabel("Fin de l’échéancier").fill("2027-03-31");await w.getByLabel("Jour mensuel d’échéance").fill("31");await w.getByRole("button",{name:"Générer l’échéancier"}).click();await w.getByText(/2027-02-28 — 50000 FCFA/).waitFor();
   await w.getByRole("button",{name:"Encaissements",exact:true}).click();assert.equal(await w.getByRole("heading",{name:/Quittance de loyer/}).count(),0);
   await w.getByLabel("Échéance à régler").selectOption({label:"2026-12-05 — 30000 FCFA"});await w.getByLabel("Montant reçu").fill("30000");await w.getByLabel("Référence d’encaissement").fill("BROWSER-RENT-02");await w.getByRole("checkbox",{name:"Je confirme avoir reçu le paiement"}).check();await w.getByRole("button",{name:"Confirmer l’encaissement"}).click();
   const qt=w.getByRole("region",{name:"Quittance de loyer"});await qt.getByRole("button",{name:"Retrouver la quittance"}).click();await qt.getByRole("img",{name:"Quittance de loyer"}).waitFor();
   const qp=p.waitForEvent("download");await qt.getByRole("button",{name:"Télécharger la quittance (PDF)"}).click();assert.match((await qp).suggestedFilename(),/^LOYABLE_Quittance_.*_QT-[a-f0-9]{32}\.pdf$/);
   if(process.env.LOYABLE_VISUAL_DIR){
    const dir=process.env.LOYABLE_VISUAL_DIR;await mkdir(dir,{recursive:true});
    for(const [panel,name,title] of [[receipt.first(),"recu","Reçu de paiement"],[qt,"quittance","Quittance de loyer"]]){
     // Only synthetic fixture documents, never session storage or live data.
     if(!(await panel.getByRole("img",{name:title,exact:true}).count())){await panel.getByRole("button",{name:name==="recu"?"Retrouver le reçu":"Retrouver la quittance"}).click()}
     const img=panel.getByRole("img",{name:title,exact:true});await img.waitFor();
     const src=await img.getAttribute("src");assert.ok(src.startsWith("data:image/png;base64,"));
     await writeFile(resolve(dir,name+".png"),Buffer.from(src.split(",")[1],"base64"));
     const pending=p.waitForEvent("download");await panel.getByRole("button",{name:name==="recu"?"Télécharger le reçu (PDF)":"Télécharger la quittance (PDF)"}).click();await (await pending).saveAs(resolve(dir,name+".pdf"));
    }
   }
   const finance=w.getByRole("region",{name:"Finances immobilières"});
   await finance.getByRole("button",{name:"Devis et dépenses"}).click();await finance.getByLabel("Logement",{exact:true}).selectOption({label:"Studio E2E"});await finance.getByLabel("Type").selectOption("quote");await finance.getByLabel("Description").fill("Plomberie");await finance.getByLabel("Date",{exact:true}).fill("2026-11-01");await finance.getByLabel("Montant",{exact:true}).fill("25000");await finance.getByLabel("Référence",{exact:true}).fill("WEB-QUOTE-01");await finance.getByRole("button",{name:"Enregistrer",exact:true}).click();await finance.getByText(/WEB-QUOTE-01 — Devis/).waitFor();
   await finance.getByLabel("Type").selectOption("expense");await finance.getByLabel("Devis associé (facultatif)").selectOption({label:"WEB-QUOTE-01"});await finance.getByLabel("Montant",{exact:true}).fill("20000");await finance.getByLabel("Référence",{exact:true}).fill("WEB-EXPENSE-01");await finance.getByRole("button",{name:"Enregistrer",exact:true}).click();await finance.getByText(/WEB-EXPENSE-01 — Dépense/).waitFor();
   await finance.getByRole("button",{name:"Cautions",exact:true}).click();await finance.getByLabel("Bail",{exact:true}).selectOption({index:1});await finance.getByLabel("Type").selectOption("received");await finance.getByLabel("Date",{exact:true}).fill("2026-11-01");await finance.getByLabel("Montant",{exact:true}).fill("100000");await finance.getByLabel("Référence",{exact:true}).fill("WEB-DEP-01");await finance.getByLabel("Justification").fill("Caution reçue avec justificatif");await finance.getByRole("button",{name:"Enregistrer",exact:true}).click();await finance.getByText("Cautions détenues (total) : 100000 FCFA",{exact:true}).waitFor();await finance.getByText("Solde de caution du bail : 100000 FCFA",{exact:true}).waitFor();
   const ca=finance.getByRole("region",{name:"Reçu de caution"});await ca.getByRole("button",{name:"Retrouver le reçu"}).click();await ca.getByRole("img",{name:"Reçu de caution"}).waitFor();for(const ext of ["PNG","PDF"]){const pending=p.waitForEvent("download");await ca.getByRole("button",{name:"Télécharger le reçu ("+ext+")"}).click();const download=await pending;assert.match(download.suggestedFilename(),new RegExp("^LOYABLE_Caution_.*_CAU-[a-f0-9]{32}\\."+ext.toLowerCase()+"$"));if(process.env.LOYABLE_VISUAL_DIR)await download.saveAs(resolve(process.env.LOYABLE_VISUAL_DIR,"caution."+ext.toLowerCase()))}
   console.log("LOYABLE_N4_DEPOSIT_RECEIPT_WEB_PASS");
   await finance.getByLabel("Type").selectOption("returned");await finance.getByLabel("Montant",{exact:true}).fill("40000");await finance.getByLabel("Référence",{exact:true}).fill("WEB-DEP-02");await finance.getByLabel("Justification").fill("Restitution partielle justifiée");await finance.getByRole("button",{name:"Enregistrer",exact:true}).click();await finance.getByText("Cautions détenues (total) : 60000 FCFA",{exact:true}).waitFor();await finance.getByText("Solde de caution du bail : 60000 FCFA",{exact:true}).waitFor();await finance.getByLabel("Montant",{exact:true}).fill("60001");if(!await finance.getByRole("button",{name:"Enregistrer",exact:true}).isDisabled())throw new Error("Deposit withdrawal above selected lease balance must be disabled");
   await finance.getByRole("button",{name:"Synthèse et calendrier"}).click();await finance.getByLabel("Mois",{exact:true}).fill("2026-11");await finance.getByText("Dépenses réelles : 20000 FCFA",{exact:true}).waitFor();await finance.getByText("Cautions détenues (total) : 60000 FCFA",{exact:true}).waitFor();
   await p.locator('.ok-nav a[href="#loyable-documents"]').click();const history=p.getByRole("region",{name:"Historique des justificatifs"});await history.getByRole("button",{name:"Afficher mes justificatifs"}).click();await history.getByRole("region",{name:"Reçu de caution"}).waitFor();assert.equal(await history.getByRole("region",{name:"Quittance de loyer"}).count(),1);
   console.log("LOYABLE_N4_ARCHIVE_HISTORY_WEB_PASS");
   await p.locator('.ok-nav a[href="#loyable-finance"]').click();await finance.getByText("Logements sous bail pendant le mois : 0",{exact:true}).waitFor();await finance.getByLabel("Mois",{exact:true}).fill("2026-12");await finance.getByText("Logements sous bail pendant le mois : 1",{exact:true}).waitFor();await finance.getByText("Solde actuel des loyers du mois : 0 FCFA",{exact:true}).waitFor();await finance.getByLabel("Site du rapport").selectOption(propertyFixture.emptySite);await finance.getByText("Logements au patrimoine actuel : 0",{exact:true}).waitFor();await finance.getByText("Cautions détenues (site) : 0 FCFA",{exact:true}).waitFor();await finance.getByLabel("Site du rapport").selectOption(propertyFixture.site);await finance.getByText("Cautions détenues (site) : 60000 FCFA",{exact:true}).waitFor();await finance.getByLabel("Mois",{exact:true}).fill("2027-11");await finance.getByText("2027-11-30 — Studio E2E",{exact:true}).waitFor();await finance.getByLabel("Site du rapport").selectOption("");await finance.getByText("Cautions détenues (total) : 60000 FCFA",{exact:true}).waitFor();console.log("LOYABLE_N4_SITE_REPORT_BROWSER_PASS");await p.locator('.ok-nav a[href="#loyable-housing"]').click();await w.getByRole("button",{name:"Patrimoine",exact:true}).click();await w.getByLabel("Logement à renommer").selectOption({label:"Studio E2E"});await w.getByLabel("Nouveau nom du logement",{exact:true}).fill("Studio E2E rénové");await w.getByRole("button",{name:"Renommer le logement"}).click();await w.locator("article").filter({hasText:/^Studio E2E rénové$/}).waitFor();console.log("LOYABLE_N4_RENAME_BROWSER_PASS");
   await p.locator('.ok-nav a[href="#loyable-tenants"]').click();await w.getByRole("button",{name:"Fiches locataires",exact:true}).click();const record=w.getByRole("region",{name:"Fiches locataires"});await record.getByLabel("Rechercher un locataire").fill("no-tenant-fixture-000");await record.getByText("Aucun locataire trouvé",{exact:true}).waitFor();await record.getByLabel("Rechercher un locataire").fill("");await record.getByLabel("Dossier locataire").selectOption(propertyFixture.membership);await record.getByText("Historique des baux",{exact:true}).waitFor();await record.getByText(/Studio E2E rénové — 2026-12-01/).waitFor();await record.getByLabel("Téléphone du locataire",{exact:true}).fill("abc");if(!await record.getByRole("button",{name:"Enregistrer les coordonnées"}).isDisabled())throw new Error("Invalid phone accepted");await record.getByLabel("Téléphone du locataire",{exact:true}).fill("699000001");await record.getByLabel("Personne à contacter en cas d’urgence",{exact:true}).fill("Contact fixture");await record.getByLabel("Numéro de téléphone d’urgence",{exact:true}).fill("699000002");await record.getByRole("button",{name:"Enregistrer les coordonnées"}).click();await record.getByText("699000001 Contact fixture 699000002",{exact:true}).waitFor();await record.getByLabel("Dossier locataire").selectOption("");await record.getByLabel("Dossier locataire").selectOption(propertyFixture.membership);assert.equal(await record.getByLabel("Téléphone du locataire",{exact:true}).inputValue(),"699000001");console.log("LOYABLE_N4_TENANT_CONTACT_BROWSER_PASS");
   console.log("LOYABLE_N4_FINANCE_BROWSER_PASS: quote, actual linked expense, deposit receipt/return, separate totals");
   console.log("LOYABLE_N4_SCHEDULE_QUITTANCE_BROWSER_PASS: monthly schedule, no premature discharge, settled rent discharge and PDF");
   await p.goto("https://127.0.0.1:4443/?receipt="+archive+"#loyable-documents");const archivePanel=p.getByRole("region",{name:"Reçu de paiement"}).first();await archivePanel.getByRole("button",{name:"Retrouver le reçu"}).click();await archivePanel.getByRole("img",{name:"Reçu de paiement"}).waitFor();
   console.log("LOYABLE_N4_RECEIPT_WEB_PASS: archived confirmation, PNG/PDF download bytes, durable lookup after navigation");
   const advanced=p.getByRole("region",{name:"Gestion locative avancée"});await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByRole("button",{name:"Contrats privés",exact:true}).waitFor();
   const bulk=async(page,operation,input={})=>page.evaluate(async({operation,input})=>{const r=await fetch("/session/property_workspace",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app_code:"loyable",action:"property_workspace",operation,input})});return {status:r.status,...await r.json()}},{operation,input});
   const list=(await bulk(p,"bulk_list")).data;const lid=list.leases[0].id, arrear=list.dues.find(x=>x.due_on==="2026-09-05").id, jan=list.dues.find(x=>x.due_on==="2027-01-31").id;
   await advanced.getByLabel("Bail",{exact:true}).selectOption(lid);
   const contractBytes=Buffer.from("%PDF-1.4\n% synthetic contract fixture\n%%EOF\n");await advanced.getByLabel("Contrats privés",{exact:true}).setInputFiles({name:"contract.pdf",mimeType:"application/pdf",buffer:contractBytes});
   await advanced.getByRole("button",{name:"Déposer le contrat",exact:true}).click();await advanced.getByRole("button",{name:"Télécharger le contrat",exact:true}).waitFor();const contractId=(await bulk(p,"bulk_list")).data.contracts[0].id;
   const tenantCtx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block"});const tenantP=await tenantCtx.newPage();await tenantP.goto("https://127.0.0.1:4443/");await tenantP.getByLabel("Identifiant LOYABLE").fill(propertyFixture.tenantLogin);await tenantP.getByLabel("Mot de passe",{exact:true}).fill(propertyFixture.tenantPassword);await tenantP.getByRole("checkbox").check();await tenantP.getByRole("button",{name:"Se connecter",exact:true}).click();
   const ta=tenantP.getByRole("region",{name:"Gestion locative avancée"});await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByRole("button",{name:"Télécharger le contrat",exact:true}).waitFor();const tdload=tenantP.waitForEvent("download");await ta.getByRole("button",{name:"Télécharger le contrat",exact:true}).click();const file=await tdload;const rs=await file.createReadStream(),buffers=[];for await(const b of rs)buffers.push(b);assert.deepEqual(Buffer.concat(buffers),contractBytes);
   await advanced.getByRole("button",{name:"Révoquer le contrat",exact:true}).click();await advanced.getByText(/Révoqué/).waitFor();assert.notEqual((await bulk(tenantP,"contract_get",{contract_id:contractId})).status,200);console.log("LOYABLE_N4_CONTRACT_E2E_PASS");await p.locator('.ok-nav a[href="#loyable-finance"]').click();
   await ta.getByRole("button",{name:"Déclarations locatives",exact:true}).click();await ta.getByLabel("Échéance",{exact:true}).selectOption(arrear);await ta.getByLabel("Montant FCFA",{exact:true}).fill("10000");await ta.getByLabel("Référence",{exact:true}).fill("WEB-DECL-01");await ta.getByRole("button",{name:"Déclarer le loyer",exact:true}).click();await ta.getByText("WEB-DECL-01 — 10000 FCFA — En attente",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.declarations.find(x=>x.reference==="WEB-DECL-01")?.state,"pending");await ta.getByLabel("Joindre un justificatif",{exact:true}).setInputFiles({name:"preuve.pdf",mimeType:"application/pdf",buffer:contractBytes});await ta.getByRole("button",{name:"Déposer le justificatif",exact:true}).click();await ta.getByRole("button",{name:"Télécharger le justificatif",exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.dues.find(x=>x.id===arrear).balance,80000);
   await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByRole("button",{name:"Déclarations locatives",exact:true}).click();const proofDownload=p.waitForEvent("download");await advanced.getByRole("button",{name:"Télécharger le justificatif",exact:true}).click();const proofDoc=await proofDownload;const proofStream=await proofDoc.createReadStream(),proofBuffers=[];for await(const b of proofStream)proofBuffers.push(b);assert.deepEqual(Buffer.concat(proofBuffers),contractBytes);console.log("LOYABLE_N4_DECLARATION_PROOF_E2E_PASS");await advanced.getByLabel("Motif de décision").fill("Encaissement vérifié fixture");await advanced.getByRole("checkbox",{name:"Confirmer l’encaissement réel"}).check();await advanced.getByRole("button",{name:"Confirmer la déclaration",exact:true}).click();await advanced.getByText("WEB-DECL-01 — 10000 FCFA — Confirmée",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.dues.find(x=>x.id===arrear).balance,70000);console.log("LOYABLE_N4_DECLARATION_E2E_PASS");
   await advanced.getByRole("button",{name:"Relances des impayés",exact:true}).click();await advanced.getByLabel("Échéance",{exact:true}).selectOption(arrear);await advanced.getByRole("button",{name:"Préparer la relance",exact:true}).click();await advanced.getByRole("button",{name:"Approuver la relance",exact:true}).click();await advanced.getByText(/70000 FCFA — Approuvée/).waitFor();console.log("LOYABLE_N4_REMINDER_E2E_PASS");
   await advanced.getByRole("button",{name:"Publier dans l’espace locataire"}).click();await advanced.getByText("Publiée",{exact:true}).waitFor();await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByRole("button",{name:"Relances des impayés",exact:true}).click();await ta.getByRole("button",{name:"Marquer la relance comme lue"}).click();await ta.getByText("Publiée — Lue",{exact:true}).waitFor();await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByText("Publiée — Lue",{exact:true}).waitFor();console.log("LOYABLE_N4_REMINDER_DELIVERY_E2E_PASS");
   await advanced.getByRole("button",{name:"Ventilation des loyers",exact:true}).click();await advanced.getByLabel("Bail",{exact:true}).selectOption(lid);await advanced.getByLabel("Référence",{exact:true}).fill("WEB-BATCH-01");await advanced.getByLabel("Échéance 1",{exact:true}).selectOption(arrear);await advanced.getByLabel("Montant à affecter 1",{exact:true}).fill("5000");await advanced.getByLabel("Échéance 2",{exact:true}).selectOption(jan);await advanced.getByLabel("Montant à affecter 2",{exact:true}).fill("5000");await advanced.getByRole("checkbox",{name:"Confirmer l’encaissement réel"}).check();await advanced.getByRole("button",{name:"Confirmer la ventilation",exact:true}).click();await advanced.getByText("WEB-BATCH-01 — 10000 FCFA",{exact:true}).waitFor();const after=(await bulk(p,"bulk_list")).data;assert.equal(after.dues.find(x=>x.id===arrear).balance,65000);assert.equal(after.dues.find(x=>x.id===jan).balance,45000);console.log("LOYABLE_N4_ALLOCATION_E2E_PASS");
   await advanced.getByRole("button",{name:"Avances non affectées",exact:true}).click();await advanced.getByLabel("Bail de l’avance",{exact:true}).selectOption(lid);await advanced.getByLabel("Montant de l’avance",{exact:true}).fill("15000");await advanced.getByLabel("Référence de l’avance",{exact:true}).fill("WEB-ADVANCE-01");await advanced.getByRole("checkbox",{name:"Confirmer la réception de l’avance"}).check();await advanced.getByRole("button",{name:"Enregistrer l’avance",exact:true}).click();await advanced.getByText("Solde d’avance : 15000 FCFA",{exact:true}).waitFor();const aid=(await bulk(p,"bulk_list")).data.advances[0].id;await advanced.getByLabel("Avance à affecter",{exact:true}).selectOption(aid);await advanced.getByLabel("Échéance à solder par avance",{exact:true}).selectOption(arrear);await advanced.getByLabel("Montant de l’affectation",{exact:true}).fill("5000");await advanced.getByRole("button",{name:"Affecter l’avance",exact:true}).click();await advanced.getByText("Solde d’avance : 10000 FCFA",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.dues.find(x=>x.id===arrear).balance,60000);await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByRole("button",{name:"Avances non affectées",exact:true}).click();await ta.getByText("Solde d’avance : 10000 FCFA",{exact:true}).waitFor();console.log("LOYABLE_N4_ADVANCE_E2E_PASS");
   await advanced.getByLabel("Montant remboursé",{exact:true}).fill("10001");await advanced.getByLabel("Référence du remboursement",{exact:true}).fill("WEB-ADVANCE-REFUND");await advanced.getByLabel("Motif du remboursement",{exact:true}).fill("Remboursement réel fixture");await advanced.getByRole("checkbox",{name:"Confirmer le remboursement effectué"}).check();assert.equal(await advanced.getByRole("button",{name:"Enregistrer le remboursement",exact:true}).isDisabled(),true);await advanced.getByLabel("Montant remboursé",{exact:true}).fill("3000");await advanced.getByRole("button",{name:"Enregistrer le remboursement",exact:true}).click();await advanced.getByText("Solde d’avance : 7000 FCFA",{exact:true}).waitFor();await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByText("Solde d’avance : 7000 FCFA",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.dues.find(x=>x.id===arrear).balance,60000);console.log("LOYABLE_N4_ADVANCE_REFUND_E2E_PASS");
   await advanced.getByRole("button",{name:"Refacturation",exact:true}).click();assert.notEqual((await bulk(p,"record_rebill",{event_id:crypto.randomUUID(),lease_id:lid,expense_id:after.expenses[0].id,amount:10000,note:"Fixture sans autorisation",authorized:false})).status,200);console.log("LOYABLE_N4_REBILL_DENIAL_E2E_PASS");
   const original=(await bulk(p,"list")).data, priorLease=crypto.randomUUID();assert.equal((await bulk(p,"create_lease",{event_id:priorLease,unit_id:original.units[0].id,membership_id:propertyFixture.membership,starts_on:"2026-11-01",ends_on:"2026-11-30",monthly_rent:50000})).status,200);
   await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByLabel("Dépense réelle",{exact:true}).selectOption(after.expenses[0].id);await advanced.getByLabel("Bail",{exact:true}).selectOption(priorLease);await advanced.getByLabel("Montant FCFA",{exact:true}).fill("10000");await advanced.getByLabel("Motif de décision").fill("Refacturation autorisée fixture");await advanced.getByRole("checkbox",{name:"Autorisation de refacturer vérifiée"}).check();await advanced.getByRole("button",{name:"Enregistrer la refacturation"}).click();await advanced.getByText("10000 FCFA — Refacturation autorisée fixture",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.rebills.length,1);console.log("LOYABLE_N4_REBILL_E2E_PASS");
   const expenseArticle=advanced.locator("article").filter({has:p.getByLabel("Joindre une pièce de dépense",{exact:true})}).first();await expenseArticle.getByLabel("Joindre une pièce de dépense",{exact:true}).setInputFiles({name:"expense.pdf",mimeType:"application/pdf",buffer:contractBytes});await expenseArticle.getByRole("button",{name:"Déposer la pièce de dépense",exact:true}).click();await expenseArticle.getByRole("button",{name:"Télécharger la pièce de dépense",exact:true}).waitFor();const edl=p.waitForEvent("download");await expenseArticle.getByRole("button",{name:"Télécharger la pièce de dépense",exact:true}).click();const ed=await edl;assert.ok(ed.suggestedFilename().startsWith("LOYABLE_Piece_Depense_"));const es=await ed.createReadStream(),eb=[];for await(const b of es)eb.push(b);assert.deepEqual(Buffer.concat(eb),contractBytes);const ep=(await bulk(p,"bulk_list")).data.expense_proofs[0];assert.notEqual((await bulk(tenantP,"expense_proof_get",{expense_id:ep.expense_id,proof_id:ep.id})).status,200);console.log("LOYABLE_N4_EXPENSE_PROOF_E2E_PASS");
   const rid=(await bulk(p,"bulk_list")).data.rebills[0].id;await advanced.getByLabel("Charge à régler",{exact:true}).selectOption(rid);await advanced.getByLabel("Régler une charge — Montant FCFA",{exact:true}).fill("4000");await advanced.getByLabel("Régler une charge — Référence",{exact:true}).fill("WEB-REBILL-PAY");await advanced.getByRole("checkbox",{name:"Confirmer le règlement de charge"}).check();await advanced.getByRole("button",{name:"Confirmer le règlement de charge",exact:true}).click();await advanced.getByText("Solde de charge : 6000 FCFA",{exact:true}).waitFor();await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByRole("button",{name:"Refacturation",exact:true}).click();await ta.getByText("Solde de charge : 6000 FCFA",{exact:true}).waitFor();console.log("LOYABLE_N4_REBILL_SETTLEMENT_E2E_PASS");
   await advanced.getByLabel("Charge à régler",{exact:true}).selectOption(rid);await advanced.getByLabel("Régler une charge — Montant FCFA",{exact:true}).fill("6001");await advanced.getByLabel("Régler une charge — Référence",{exact:true}).fill("WEB-REBILL-FINAL");await advanced.getByRole("checkbox",{name:"Confirmer le règlement de charge"}).check();assert.equal(await advanced.getByRole("button",{name:"Confirmer le règlement de charge",exact:true}).isDisabled(),true);await advanced.getByLabel("Régler une charge — Montant FCFA",{exact:true}).fill("6000");await advanced.getByRole("button",{name:"Confirmer le règlement de charge",exact:true}).click();await advanced.getByText("Solde de charge : 0 FCFA",{exact:true}).waitFor();await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByText("Solde de charge : 0 FCFA",{exact:true}).waitFor();console.log("LOYABLE_N4_REBILL_FULL_SETTLEMENT_E2E_PASS");
   await p.locator('.ok-nav a[href="#loyable-documents"]').click();await history.getByRole("button",{name:"Afficher mes justificatifs"}).click();
   for(const [label,prefix] of [["Reçu d’avance","Avance"],["Reçu de remboursement","Remboursement_Avance"],["Reçu de charge","Charge"]]){
    const panels=history.getByRole("region",{name:label,exact:true});await panels.first().waitFor();assert.equal(await panels.count(),prefix==="Charge"?2:1);
    for(const panel of await panels.all()){await panel.getByRole("button",{name:"Retrouver le reçu",exact:true}).click();await panel.getByRole("img",{name:label,exact:true}).waitFor();for(const ext of ["PNG","PDF"]){const pending=p.waitForEvent("download");await panel.getByRole("button",{name:"Télécharger le reçu ("+ext+")",exact:true}).click();const d=await pending;assert.ok(d.suggestedFilename().startsWith("LOYABLE_"+prefix+"_"));assert.ok(d.suggestedFilename().endsWith("."+ext.toLowerCase()));}}
   }
   console.log("LOYABLE_N4_FINANCE_RECEIPTS_E2E_PASS");
   await p.locator('.ok-nav a[href="#loyable-housing"]').click();const historical=crypto.randomUUID();assert.equal((await bulk(p,"create_lease",{event_id:historical,unit_id:original.units[0].id,membership_id:propertyFixture.membership,starts_on:"2026-06-01",ends_on:"2026-06-30",monthly_rent:50000})).status,200);await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByRole("button",{name:"Calendrier des baux",exact:true}).click();await advanced.getByLabel("Date du calendrier",{exact:true}).fill("2026-06-10");await advanced.getByLabel("Bail concerné",{exact:true}).selectOption(historical);await advanced.getByLabel("Date du préavis",{exact:true}).fill("2026-06-10");await advanced.getByLabel("Fin proposée",{exact:true}).fill("2026-06-30");await advanced.getByLabel("Motif du préavis ou de clôture").fill("Préavis fixture juin");await advanced.getByRole("button",{name:"Consigner le préavis",exact:true}).click();await advanced.getByText("Préavis fixture juin — 2026-06-30",{exact:true}).waitFor();await advanced.getByRole("button",{name:"Vue journalière",exact:true}).click();assert.equal(await advanced.getByText(/2026-06-01 — Début de bail/).count(),0);await advanced.getByRole("checkbox",{name:"Confirmer la fin effective"}).check();await advanced.getByRole("button",{name:"Clôturer le bail",exact:true}).click();await advanced.getByText("Bail clôturé",{exact:true}).waitFor();await advanced.getByLabel("Nouvelle date de fin",{exact:true}).fill("2026-07-31");await advanced.getByRole("checkbox",{name:"Confirmer le renouvellement à loyer inchangé"}).check();await advanced.getByRole("button",{name:"Renouveler le bail",exact:true}).click();await advanced.getByText("Bail renouvelé",{exact:true}).waitFor();const updated=(await bulk(p,"bulk_list")).data;const renewed=updated.leases.find(x=>x.starts_on==="2026-07-01"&&x.ends_on==="2026-07-31"&&x.monthly_rent===50000);assert.ok(renewed);const conflictId=crypto.randomUUID();assert.notEqual((await bulk(p,"renew_lease",{event_id:conflictId,lease_id:renewed.id,ends_on:"2027-01-31",confirmed:true})).status,200);assert.equal((await bulk(p,"bulk_list")).data.leases.some(x=>x.id===conflictId),false);await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByRole("button",{name:"Calendrier des baux",exact:true}).click();await ta.getByLabel("Date du calendrier",{exact:true}).fill("2026-06-10");await ta.getByText("Préavis fixture juin — 2026-06-30",{exact:true}).waitFor();console.log("LOYABLE_N4_LEASE_CALENDAR_E2E_PASS");
   await ta.getByRole("button",{name:"Demandes de bail",exact:true}).click();await ta.getByLabel("Bail concerné",{exact:true}).selectOption(lid);await ta.getByLabel("Type de demande",{exact:true}).selectOption("renewal");await ta.getByLabel("Date proposée",{exact:true}).fill("2028-11-30");await ta.getByLabel("Motif de la demande",{exact:true}).fill("Renouvellement demandé fixture");await ta.getByRole("button",{name:"Envoyer la demande",exact:true}).click();await ta.getByText("Renouvellement demandé fixture",{exact:true}).waitFor();
   await advanced.getByRole("button",{name:"Actualiser les opérations"}).click();await advanced.getByRole("button",{name:"Demandes de bail",exact:true}).click();const reqArticle=advanced.locator("article").filter({hasText:"Renouvellement demandé fixture"});await reqArticle.getByText("En attente",{exact:true}).waitFor();await advanced.getByLabel("Réponse du bailleur",{exact:true}).fill("Accord de principe fixture");await reqArticle.getByRole("button",{name:"Accepter la demande",exact:true}).click();await reqArticle.getByText("Acceptée",{exact:true}).waitFor();await ta.getByRole("button",{name:"Actualiser les opérations"}).click();await ta.getByText("Accord de principe fixture",{exact:true}).waitFor();assert.equal((await bulk(p,"bulk_list")).data.leases.find(x=>x.id===lid).ends_on,"2027-11-30");assert.equal((await bulk(p,"bulk_list")).data.leases.find(x=>x.id===lid).renewed_to,null);console.log("LOYABLE_N4_LEASE_REQUEST_E2E_PASS");
   await p.locator('.ok-nav a[href="#loyable-finance"]').click();await advanced.getByRole("button",{name:"Journal de trésorerie",exact:true}).click();await advanced.getByLabel("Mois comptable").fill("2026-11");await advanced.getByRole("button",{name:"Charger le journal",exact:true}).click();await advanced.getByText("Journal de trésorerie — non certifié",{exact:true}).waitFor();const csvDownload=p.waitForEvent("download");await advanced.getByRole("button",{name:"Exporter CSV",exact:true}).click();assert.match((await csvDownload).suggestedFilename(),/^LOYABLE_Journal_2026-11\.csv$/);console.log("LOYABLE_N4_ACCOUNTING_E2E_PASS");
   const {qualifyN4Remaining}=await import("./n4-exhaustive-browser.mjs");
   await qualifyN4Remaining({p,tenantP,browser,bulk,w,advanced,propertyFixture,lid,arrear});
   await tenantCtx.close();
   await pc.close();console.log("LOYABLE_N4_BROWSER_PASS: real login, unit, lease, due, partial confirmed cash, balance and reload");
  }

  console.log("LOYABLE_OWNER_ACCOUNTS_BROWSER_PASS: authorized site selection, provisioning, one-time credential display and recovery list");
  console.log("LOYABLE_REAL_CHROMIUM_PASS: HTTPS cookie bridge, GoTrue login, temporary password, separate consent, discovery, role, restore, logout");
 }finally{await browser?.close();await new Promise(ok=>server.close(ok))}
}
