// Provenance: packages/core-web/src/inventory/duo-stock-import.mjs @ 534d397de7a4657900a87c2f2548792e1fb754d1
// Parser transferred from BOOTIK stock-import.mjs (blob c4ae200e0b502f17d2c388445d7c5d04eeb34127).
// Narrow, pure preview only. No storage, network, spreadsheet evaluation or stock mutation.
export function parseCsv(source){
 if(typeof source!=='string'||source.length>10000||source.includes('\u0000'))throw Error('INVALID_CSV');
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

const profiles=Object.freeze({kiosko:['accessories','telecom','office_supplies','general_goods']});
const fields=['nom','sku','unite','prix_fcfa','quantite_initiale','code_barres','categorie'];
const required=fields.slice(0,5);
const units=new Set(['piece','bouteille','carton','pack','sac','kg','g','l','ml']);
const indivisible=new Set(['piece','bouteille','carton','pack','sac']);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_');
const clean=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)&&!/^\s*[=+@-]/.test(v);
function amount(v,integer){if(typeof v!=='string'||!(integer?/^\d+$/:/^\d+(?:[.,]\d{1,3})?$/).test(v))throw Error('INVALID_NUMBER');const [whole,fraction='']=v.replace(',','.').split('.');const n=Number(whole)*1000+Number(fraction.padEnd(3,'0'));if(!Number.isSafeInteger(n)||n<0||n>1000000000000)throw Error('INVALID_NUMBER');return integer?n/1000:n;}
export function stockProfiles(appId){if(!Object.hasOwn(profiles,appId))throw Error('INVALID_APP');return [...profiles[appId]];}
export function previewKioskoStock(appId,profile,csv){
 if(!stockProfiles(appId).includes(profile))throw Error('INVALID_PROFILE');
 const rows=parseCsv(csv);
 if(rows.length<2||rows.length>31)throw Error('INVALID_ROW_COUNT');
 const header=rows.shift().map(norm);
 if(new Set(header).size!==header.length||header.some(k=>!fields.includes(k))||required.some(k=>!header.includes(k)))throw Error('INVALID_HEADERS');
 const seenSku=new Set(),seenBar=new Set();
 return rows.map((row,i)=>{
  try{
   if(row.length!==header.length)throw Error('INVALID_COLUMNS');
   const p=Object.fromEntries(header.map((k,j)=>[k,row[j].trim()]));
   const sku=p.sku.toUpperCase(),unit=norm(p.unite),barcode=p.code_barres??'',category=p.categorie??'';
   if(!clean(p.nom,100)||!clean(sku,64)||!/^[-A-Z0-9_]+$/.test(sku)||!units.has(unit)||barcode&&!/^\d{1,32}$/.test(barcode)||category&&!clean(category,80))throw Error('INVALID_ITEM');
   const priceXaf=amount(p.prix_fcfa,true),quantityMilli=amount(p.quantite_initiale,false);
   if(indivisible.has(unit)&&quantityMilli%1000!==0)throw Error('INDIVISIBLE_UNIT');
   if(seenSku.has(sku)||barcode&&seenBar.has(barcode))throw Error('DUPLICATE_ITEM');
   seenSku.add(sku);if(barcode)seenBar.add(barcode);
   return {row:i+2,status:'preview',item:{appId,profile,sku,name:p.nom,unit,priceXaf,quantityMilli,barcode,category}};
  }catch(e){return {row:i+2,status:'rejected',reason:e.message};}
 });
}
