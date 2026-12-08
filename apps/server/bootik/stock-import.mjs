// BOOTIK adaptation of NAXA importStock.ts header normalization.
// Strict CSV: no fuzzy SKU matching, no locale-dependent thousands inference, preserve barcode zeros.
export const profileColumns={
 boutique:['categorie','marque','conditionnement','contenance','type_contenant','etat_contenant','proprietaire'],superette:['categorie','marque','rayon','conditionnement','contenance','type_contenant','etat_contenant','proprietaire'],
 poissonnerie:['espece','origine','condition_conservation','presentation'],boulangerie:['famille_stock','recette_reference','conditionnement'],
 shopping:['marque','taille','couleur','collection','matiere'],alimentation:['categorie','conditionnement','marque','contenance','type_contenant','etat_contenant','proprietaire'],
 cave:['marque','contenance','type_contenant','conditionnement','etat_contenant','proprietaire'],quincaillerie:['reference_technique','dimension','matiere','conditionnement'],
 parfumerie:['marque','contenance','gamme','type_produit'],boucherie:['espece','morceau','origine','condition_conservation'],
 ferme:['production','date_collecte','origine','conditionnement'],depot_gaz:['marque','capacite','etat_bouteille','proprietaire'],
 supermarche:['departement','rayon','marque','conditionnement','contenance','type_contenant','etat_contenant','proprietaire'],brocante:['numero_inventaire','etat','provenance','article_unique'],
 boissons_brasseries:['marque','contenance','type_contenant','conditionnement','etat_contenant','proprietaire'],gaz_energie:['marque','capacite','etat_bouteille','proprietaire'],
 alimentaire_fmcg:['marque','conditionnement','origine','palette'],frais_surgeles:['origine','condition_conservation','temperature','conditionnement'],
 hygiene_entretien:['marque','format','gamme','conditionnement'],beaute_soins:['marque','format','gamme','conditionnement'],
 importateur_marques:['marque','origine','reference_import','conditionnement'],agro_intrants:['origine','famille','condition_conservation','fiche_technique']
};
const common=['nom','sku','unite','prix_fcfa','code_barres','lot','peremption','emplacement','minimum','cible','quantite_initiale','valeur_stock_ouverture_fcfa'];
export function template(profile){const cols=Object.hasOwn(profileColumns,profile)?profileColumns[profile]:null;if(!cols)throw Error('UNKNOWN_PROFILE');return '\uFEFF'+[...common,...cols].join(';')+'\r\n'}
export function parseCsv(source,maxLength=10000){
 if(typeof source!=='string'||source.length>maxLength||source.includes('\u0000'))throw Error('INVALID_CSV');
 const s=source.replace(/^\uFEFF/,'');let row=[],rows=[],field='',quoted=false,closed=false;
 const pushField=()=>{row.push(field);field='';closed=false};const pushRow=()=>{pushField();if(row.some(x=>x.trim()!==''))rows.push(row);row=[]};
 for(let i=0;i<s.length;i++){const ch=s[i];
  if(quoted){if(ch==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=ch;continue}
  if(ch==='"'){if(field||closed)throw Error('INVALID_CSV_QUOTE');quoted=true}
  else if(ch===';')pushField();else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&s[i+1]==='\n')i++;pushRow()}
  else{if(closed)throw Error('INVALID_CSV_QUOTE');field+=ch}
 }
 if(quoted)throw Error('INVALID_CSV_QUOTE');if(field||row.length||closed)pushRow();return rows;
}
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_');
const decimal=(s,integer=false)=>{const v=String(s??'').trim();if(!v)return 0;if(!/^[0-9]+(?:[.,][0-9]{1,6})?$/.test(v))throw Error('NOMBRE_INVALIDE');const n=Number(v.replace(',','.'));if(!Number.isFinite(n)||n<0||n>1000000000||(integer&&!Number.isSafeInteger(n)))throw Error('NOMBRE_INVALIDE');return n};
export function previewCsv(profile,source,normalizeMaster){
 if(!Object.hasOwn(profileColumns,profile))throw Error('CSV_1_A_30_LIGNES');
 const rows=parseCsv(source),fields=[...common,...profileColumns[profile]];if(rows.length<2||rows.length>31)throw Error('CSV_1_A_30_LIGNES');
 const header=rows.shift().map(norm);if(new Set(header).size!==header.length||header.some(x=>!fields.includes(x))||!['nom','sku','unite','prix_fcfa'].every(x=>header.includes(x)))throw Error('ENTETES_INVALIDES');
 const seenSku=new Set(),seenBar=new Set();
 return rows.map((row,i)=>{try{
  if(row.length!==header.length)throw Error('COLONNES_INVALIDES');const p=Object.fromEntries(header.map((k,j)=>[k,row[j].trim()]));
  if(!p.prix_fcfa)throw Error('PRIX_REQUIS');
  const attributes={};for(const field of profileColumns[profile]){const val=p[field]??'';if(val.length>160)throw Error('ATTRIBUT_TROP_LONG');if(val)attributes[field]=val}
  if(profile==='brocante'&&attributes.article_unique&&!['oui','non'].includes(norm(attributes.article_unique)))throw Error('ARTICLE_UNIQUE_OUI_NON');
  const serialized=profile==='brocante'&&norm(attributes.article_unique)==='oui';const quantity=decimal(p.quantite_initiale);
  if(serialized&&quantity>0)throw Error('ARTICLE_UNIQUE_STOCK_DEDIE_REQUIS');
  if(['unit','unite','piece','bouteille','carton','pack','sac','casier','palette'].includes(norm(p.unite))&&!Number.isInteger(quantity))throw Error('UNITE_INDIVISIBLE');
  const expiry=p.peremption??'';if(expiry){const t=new Date(expiry+'T00:00:00Z');if(!Number.isFinite(t.getTime())||t.toISOString().slice(0,10)!==expiry||expiry<new Date().toISOString().slice(0,10))throw Error('PEREMPTION_INVALIDE')}
  const data=normalizeMaster('item',{name:p.nom,sku:p.sku,unit:p.unite,price_fcfa:decimal(p.prix_fcfa,true),barcode:p.code_barres,lot_code:p.lot,expiry,location:p.emplacement,minimum_quantity:decimal(p.minimum),target_quantity:decimal(p.cible)});
  if(seenSku.has(data.sku)||(data.barcode&&seenBar.has(data.barcode)))throw Error('DOUBLON_FICHIER');
  seenSku.add(data.sku);if(data.barcode)seenBar.add(data.barcode);
  const openingValue=p.valeur_stock_ouverture_fcfa;
  let opening_value_fcfa;
  if(openingValue!==undefined&&openingValue!==''){
   if(!/^[0-9]{1,16}$/.test(openingValue)||!Number.isSafeInteger(Number(openingValue))||quantity<=0)throw Error('VALEUR_OUVERTURE_INVALIDE');
   opening_value_fcfa=Number(openingValue);
  }
  return {row:i+2,status:'create',data:{...data,attributes,is_serialized:serialized},quantity,...(opening_value_fcfa===undefined?{}:{opening_value_fcfa})};
 }catch(e){return {row:i+2,status:'reject',reason:e.message||'LIGNE_INVALIDE'}}});
}

 
// Import 360 D19A: syntax-only partner staging; no database writes, no network membership.
// Stable external references are scoped and persisted only by a future transactional adapter.
const partnerFields=Object.freeze({
 customer:Object.freeze(['reference_externe','nom','telephone','email']),
 supplier:Object.freeze(['reference_externe','nom','telephone','email','whatsapp','delai_reglement_jours'])
});
export function partnerTemplate(kind){
 const fields=Object.hasOwn(partnerFields,kind)?partnerFields[kind]:null;
 if(!fields)throw Error('TYPE_TIERS_INVALIDE');
 return '\uFEFF'+fields.join(';')+'\r\n';
}
export function previewPartnerCsv(kind,source,normalizeMaster){
 const fields=Object.hasOwn(partnerFields,kind)?partnerFields[kind]:null;
 if(!fields)throw Error('TYPE_TIERS_INVALIDE');
 const rows=parseCsv(source,250000);
 if(rows.length<2||rows.length>1001)throw Error('CSV_TIERS_1_A_1000_ENREGISTREMENTS');
 const header=rows.shift().map(norm);
 if(new Set(header).size!==header.length||header.some(x=>!fields.includes(x))||
   !['reference_externe','nom',...(kind==='supplier'?['delai_reglement_jours']:[])].every(x=>header.includes(x)))throw Error('ENTETES_INVALIDES');
 const refAt=header.indexOf('reference_externe'),counts=new Map();
 const refOf=row=>String(row[refAt]??'').trim().toUpperCase();
 for(const row of rows){const ref=refOf(row);if(ref)counts.set(ref,(counts.get(ref)??0)+1)}
 return rows.map((row,i)=>{
  const record=i+1;
  try{
   if(row.length!==header.length)throw Error('COLONNES_INVALIDES');
   const p=Object.fromEntries(header.map((k,j)=>[k,row[j].trim()]));
   const external_ref=refOf(row);
   if(!/^[A-Z0-9][A-Z0-9._/-]{0,79}$/.test(external_ref))throw Error('REFERENCE_EXTERNE_INVALIDE');
   if(counts.get(external_ref)!==1)throw Error('DOUBLON_FICHIER');
   const input={name:p.nom,phone:p.telephone??'',email:p.email??''};
   if(kind==='supplier'){
    if(!/^\d{1,3}$/.test(p.delai_reglement_jours))throw Error('INVALID_TERMS');
    Object.assign(input,{whatsapp:p.whatsapp??'',terms_days:Number(p.delai_reglement_jours)});
   }
   return {record,status:'valid',external_ref,data:normalizeMaster(kind,input)};
  }catch(e){return {record,status:'reject',reason:e.message||'LIGNE_INVALIDE'}}
 });
}


// C04/P2: pure preparation for existing atomic stock-import-apply segments.
// No DB writes, no automatic confirmation, no new API permissions.
export const STOCK_IMPORT_PLAN_VERSION=1;
export function splitStockCsv(source,scope){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!scope||!uuid.test(String(scope.site_id??''))||!uuid.test(String(scope.activity_id??'')))throw Error('INVALID_IMPORT_SCOPE');
 const rows=parseCsv(source,250000);
 if(rows.length<2||rows.length>1001)throw Error('CSV_1_A_1000_ENREGISTREMENTS');
 const header=rows.shift();
 const encode=row=>row.map(value=>'"'+value.replace(/"/g,'""')+'"').join(';');
 const head=encode(header);
 const encoder=new TextEncoder();
 // Measure the real operation envelope, including JSON escaping and UTF-8 bytes.
 // Placeholder is the exact length of a UUID; caller must persist a real batch ID before sending.
 const fits=csv=>csv.length<=10000&&encoder.encode(JSON.stringify({
  app_id:'BOOTIK',site_id:scope.site_id,action:'stock-import-apply',
  payload:{activity_id:scope.activity_id,batch_id:'00000000-0000-0000-0000-000000000000',csv}
 })).length<=16384;
 const segments=[];let pending=[],offset=1;
 const finish=()=>{if(!pending.length)return;const csv=[head,...pending].join('\r\n');
  segments.push({first_record:offset,last_record:offset+pending.length-1,csv});offset+=pending.length;pending=[]};
 for(const row of rows){
  const line=encode(row);
  if(!fits([head,line].join('\r\n')))throw Error('IMPORT_RECORD_TOO_LARGE');
  if(pending.length===30||!fits([head,...pending,line].join('\r\n')))finish();
  pending.push(line);
 }
 finish();
 return {record_count:rows.length,segments};
}
export function planStockCsv(profile,source,normalizeMaster,scope){
 if(!Object.hasOwn(profileColumns,profile))throw Error('UNKNOWN_PROFILE');
 const {record_count,segments}=splitStockCsv(source,scope);
 const issues=[],sku=new Map(),barcode=new Map();
 for(const segment of segments){
  const preview=previewCsv(profile,segment.csv,normalizeMaster);
  for(const item of preview){
   const record=segment.first_record+item.row-2;
   if(item.status!=='create'){issues.push({record,reason:item.reason});continue}
   for(const [value,seen] of [[item.data.sku,sku],[item.data.barcode,barcode]]){
    if(!value)continue;
    if(seen.has(value)){issues.push({record,reason:'DOUBLON_FICHIER'});issues.push({record:seen.get(value),reason:'DOUBLON_FICHIER'})}
    else seen.set(value,record);
   }
  }
 }
 const uniqueIssues=Array.from(new Map(issues.map(issue=>[JSON.stringify(issue),issue])).values()).sort((a,b)=>a.record-b.record);
 return {version:STOCK_IMPORT_PLAN_VERSION,profile,record_count,
  site_id:scope.site_id,activity_id:scope.activity_id,
  issues:uniqueIssues,segments:uniqueIssues.length?[]:segments};
}
