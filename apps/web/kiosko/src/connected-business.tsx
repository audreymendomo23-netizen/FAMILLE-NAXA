import React,{useEffect,useRef,useState} from "react";
import {createDurableBusiness,operationSections} from "./durable-business.mjs";
import {recoveryMessage} from "./durable-treasury.mjs";
import {createTransferBridge} from "./transfer-bridge.mjs";
import {createBusinessBridge} from "./business-bridge.mjs";
const defs:any={
 products:{label:"Catalogue",id:"product_id",fields:[["sku","Référence"],["name","Article"],["price","Prix FCFA"],["stock","Stock"]],actions:[["create_product","Créer un article",["p_sku","p_name","p_price"]],["post_stock","Réceptionner",["p_product","p_supplier","p_qty","p_unit"]],["post_stock","Vendre",["p_product","p_qty"]]]},
 suppliers:{label:"Fournisseurs",id:"supplier_id",fields:[["name","Fournisseur"]],actions:[["create_supplier","Créer un fournisseur",["p_name"]]]},
 customers:{label:"Clients et crédits",id:"customer_id",fields:[["name","Client"],["outstanding","Solde dû"],["credit_limit","Plafond"]],actions:[["create_customer","Créer un client",["p_name","p_limit"]],["post_credit","Déclarer un crédit",["p_customer","p_amount","p_reference"]],["post_credit","Déclarer un remboursement",["p_customer","p_amount","p_reference"]]]},
 staff:{label:"Personnel et présence",id:"staff_id",fields:[["name","Agent"],["present","Présent"]],actions:[["create_staff_profile","Créer un profil",["p_name"]],["post_attendance","Arrivée",["p_staff"]],["post_attendance","Départ",["p_staff"]]]},
 planning:{label:"Planning",id:"shift_id",fields:[["starts_at","Début"],["ends_at","Fin"],["status","État"]],actions:[["publish_shift","Publier un horaire",["p_staff","p_start","p_end","p_break"]],["cancel_shift","Annuler un horaire",["p_existing","p_reason"]]]},
 pay:{label:"Rémunérations préparées",id:"event_id",fields:[["kind","Nature"],["amount","Montant"],["status","État"]],actions:[["prepare_pay","Préparer une rémunération",["p_staff","p_kind","p_amount","p_ref"]],["approve_pay","Approuver une préparation",["p_existing"]]]},
 loyalty:{label:"Fidélité",id:"rule_id",fields:[["threshold_xaf","Seuil"],["points_per_threshold","Points"],["terms_version","Règle"]],actions:[["define_loyalty","Définir une règle",["p_threshold","p_points","p_expiry","p_terms"]],["record_loyalty_consent","Enregistrer le consentement",["p_customer","p_rule","p_consent"]]]},
 expenses:{label:"Charges",id:"event_id",fields:[["reference","Référence"],["amount","Montant"],["category","Catégorie"]],actions:[["declare_expense","Déclarer une charge",["p_reference","p_amount","p_category"]]]},
 commissions:{label:"Commissions",id:"event_id",fields:[["reference","Référence"],["amount","Montant"],["network","Réseau"]],actions:[["declare_commission","Déclarer une commission",["p_reference","p_amount","p_network"]]]},
 transfers:{label:"Transferts de float",id:"transfer_id",fields:[["network","Réseau"],["amount","Montant"],["status","État"]],actions:[["request_float","Demander un transfert",["p_target","p_network","p_amount"]],["execute_float","Valider un transfert",["p_existing"]]]},
 journal:{label:"Journal des transactions",id:"event_id",fields:[["kind","Nature"],["network","Réseau"],["amount","Montant"],["status","État"]],actions:[]}
};
const labels:any={p_sku:"Référence article",p_name:"Nom",p_price:"Prix FCFA",p_limit:"Plafond FCFA",p_product:"Article",p_supplier:"Fournisseur",p_qty:"Quantité",p_unit:"Coût unitaire FCFA",p_customer:"Client",p_staff:"Agent",p_amount:"Montant FCFA",p_reference:"Référence",p_category:"Catégorie",p_network:"Réseau"};
Object.assign(labels,{p_start:"Début (date ISO avec +01:00)",p_end:"Fin (date ISO avec +01:00)",p_break:"Pause en minutes",p_existing:"Enregistrement",p_reason:"Motif",p_kind:"Nature",p_ref:"Référence",p_threshold:"Seuil FCFA",p_points:"Points",p_expiry:"Validité en jours",p_terms:"Version des conditions",p_rule:"Règle",p_consent:"Consentement",p_target:"Établissement destinataire"});
const nums=new Set(["p_break","p_threshold","p_points","p_expiry","p_price","p_limit","p_qty","p_unit","p_amount"]);
export function ConnectedBusiness({scope,invoke,canWrite,onLock,externalLock,sites,onTransfer}:any){
 const [transfer]=useState(()=>createTransferBridge(scope,sites,invoke));
 const [bridge]=useState(()=>createBusinessBridge(scope,invoke));const [tab,T]=useState("products"),[records,Q]=useState<any>(null),[suppliers,U]=useState<any[]>([]),[action,J]=useState(0),[input,I]=useState<any>({}),[busy,B]=useState(false),[status,M]=useState("");
 const [related,setRelated]=useState<any[]>([]);
 const recovery=useRef<any>(null);const [ready,setReady]=useState(false);
 const pending=useRef<any>(null),guard=useRef(false),alive=useRef(true);const def=defs[tab],chosen=def.actions[action];
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function load(section:string){if(alive.current)Q(null);const r=await bridge.records(section);let s:any[]=[];if(section==="products"){s=(await bridge.records("suppliers")).rows}const extra=section==="planning"||section==="pay"?"staff":section==="loyalty"?"customers":null;const rel=extra?(await bridge.records(extra)).rows:[];if(alive.current){Q(r);U(s);setRelated(rel)}}
 async function run(fn:()=>Promise<void>){if(guard.current||externalLock)return;guard.current=true;B(true);onLock(true);try{await fn()}catch(e){if(alive.current)M(pending.current?recoveryMessage(e):"Accès ou données indisponibles.")}finally{guard.current=false;if(alive.current){B(false);onLock(!!pending.current)}}}
 useEffect(()=>{Q(null);I({});J(0);if(ready&&!pending.current){M("");void run(()=>load(tab))}},[tab,ready]);
 useEffect(()=>{if(externalLock||ready||guard.current)return;void run(async()=>{recovery.current=await createDurableBusiness(scope,invoke,(req:any)=>["request_float","execute_float"].includes(req.op)?transfer.submit(req):bridge.submit(req));const restored=await recovery.current.restore();pending.current=restored;if(restored){T(operationSections[restored.request.op]||"products");M("Une demande précédente attend confirmation.")}setReady(true)})},[externalLock,ready]);
 useEffect(()=>{if(ready&&!externalLock&&!records&&!guard.current&&!pending.current)void run(()=>load(tab))},[externalLock,ready]);
 async function submit(){
  await run(async()=>{
   if(!canWrite||!ready||!recovery.current||(!pending.current&&(!records||!chosen)))throw Error("ACCESS_DENIED");
   if(!pending.current){
    const [op,label,fields]=chosen;const p:any={};
    for(const f of fields){const value=input[f];if(value===undefined||value==="")throw Error("REQUIRED");if(nums.has(f)){if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw Error("INVALID_NUMBER");p[f]=Number(value)}else if(f==="p_consent")p[f]=value==="true";else if(f!=="p_existing")p[f]=String(value)}
    const row=(field:string)=>records.rows.find((x:any)=>x[def.id]===p[field]);
    if(op==="post_stock"){const x=row("p_product");if(!x)throw Error("NO_PRODUCT");p.p_kind=label==="Vendre"?"sale":"receive";p.p_version=x.version;if(p.p_kind==="sale"){p.p_supplier=null;p.p_unit=x.price}}
    if(op==="post_credit"){const x=row("p_customer");if(!x)throw Error("NO_CUSTOMER");p.p_kind=label.includes("remboursement")?"repay":"credit";p.p_version=x.version}
    if(op==="post_attendance"){const x=row("p_staff");if(!x)throw Error("NO_STAFF");p.p_kind=label==="Arrivée"?"in":"out";p.p_version=x.version}
    let req:any;
    if(op==="request_float")req=transfer.request(p.p_target,p.p_network,p.p_amount,crypto.randomUUID());
    else if(op==="execute_float"){const row=records.rows.find((x:any)=>x.transfer_id===input.p_existing);if(!row)throw Error("NO_TRANSFER");req=await transfer.approval(row)}
    else req=bridge.prepare(op,p,input.p_existing||crypto.randomUUID());
    pending.current=await recovery.current.stage(req);
   }
   const executed=pending.current.request.op==="execute_float";const section=operationSections[pending.current.request.op]||tab;await recovery.current.send(pending.current.localId);pending.current=null;if(executed)await onTransfer();I({});M("Enregistrement reçu. Aucun règlement externe confirmé.");await load(section)
  })
 }
 const locked=busy||!!pending.current||externalLock||!ready;
 const options=(f:string)=>f==="p_target"?sites.filter((x:any)=>x.org_id===scope.orgId&&x.site_id!==scope.siteId&&x.read).map((x:any)=>[x.site_id,x.name]):f==="p_existing"?(records?.rows??[]).filter((x:any)=>tab==="planning"?x.status==="published":tab==="transfers"?x.status==="requested"&&x.requested_by!==scope.userId&&sites.some((z:any)=>z.org_id===scope.orgId&&z.site_id===x.source_site&&z.write)&&sites.some((z:any)=>z.org_id===scope.orgId&&z.site_id===x.target_site&&z.write):x.status==="prepared"&&x.actor!==scope.userId).map((x:any)=>[x[def.id],tab==="planning"?x.starts_at:tab==="transfers"?x.network+" · "+x.amount+" FCFA · "+x.transfer_id.slice(-8):x.kind+" · "+x.amount]):f==="p_rule"?(records?.rows??[]).map((x:any)=>[x.rule_id,x.terms_version]):f==="p_consent"?[["true","Consentement donné"],["false","Consentement retiré"]]:f==="p_kind"?[["advance","Avance"],["bonus","Prime"],["commercial_commission","Commission commerciale"]]:f==="p_staff"&&tab!=="staff"?related.map(x=>[x.staff_id,x.name]):f==="p_customer"&&tab==="loyalty"?related.map(x=>[x.customer_id,x.name]):f==="p_supplier"?suppliers.map(x=>[x.supplier_id,x.name]):["p_product","p_customer","p_staff"].includes(f)?(records?.rows??[]).map((x:any)=>[x[def.id],x.name]):f==="p_category"?[["rent","Loyer"],["utilities","Services"],["staff","Personnel"],["transport","Transport"],["other","Autre"]]:f==="p_network"?[["OM","Orange Money"],["MTN","MTN MoMo"]]:null;
 return <section className="k-panel"><h2>Gestion métier</h2><nav className="k-nav">{Object.entries(defs).map(([id,d]:any)=><button key={id} disabled={locked} aria-pressed={tab===id} onClick={()=>T(id)}>{d.label}</button>)}</nav><h3>{def.label}</h3><button disabled={locked} onClick={()=>run(()=>load(tab))}>Actualiser</button>
 {records&&<><p>{records.truncated?"Liste limitée aux 100 premiers résultats.":"Liste chargée."}</p><div className="k-records">{records.rows.map((row:any)=><article key={row[def.id]}>{def.fields.map(([k,label]:any)=><p key={k}><strong>{label} : </strong>{row[k]===true?"Oui":row[k]===false?"Non":String(row[k]??"—")}</p>)}</article>)}</div></>}
 {canWrite&&records&&chosen&&<><label>Action<select value={action} disabled={locked} onChange={e=>{J(Number(e.target.value));I({})}}>{def.actions.map((a:any,i:number)=><option key={i} value={i}>{a[1]}</option>)}</select></label>{chosen[2].map((f:string)=>{const choices=options(f);return <label key={f}>{labels[f]}{choices?<select disabled={locked} value={input[f]??""} onChange={e=>I({...input,[f]:e.target.value})}><option value="">Choisir</option>{choices.map(([v,label]:any)=><option key={v} value={v}>{label}</option>)}</select>:<input disabled={locked} inputMode={nums.has(f)?"numeric":"text"} value={input[f]??""} onChange={e=>I({...input,[f]:e.target.value})}/>}</label>})}<button disabled={locked} onClick={submit}>{chosen[1]}</button></>}
 {pending.current&&canWrite&&<button disabled={busy||externalLock} onClick={submit}>Reprendre la même demande</button>}{!ready&&!busy&&!externalLock&&<button onClick={()=>location.reload()}>Réessayer la récupération</button>}<p role="status">{status}</p></section>
}
