// Public editorial catalogue. Availability and release URLs must be separately verified.
export const products = [
 ["naxa","NAXA+","sante","Gérez votre pharmacie ou recherchez et réservez vos médicaments auprès des pharmacies participantes."],
 ["naxa-security","NAXA SECURITY","entreprise","Sécurité, surveillance et pointage."],
 ["naxa-hotel","NAXA HOTEL","restauration","Gestion des établissements hôteliers."],
 ["naxa-services","NAXA SERVICES","services","Gestion des pressings, salons et parfumeries."],
 ["zipple","ZIPPLE","restauration","Gestion des restaurants, bars et snacks."],
 ["grillad","GRILLAD","restauration","Gestion des activités de grillades."],
 ["bootik","BOOTIK","commerce","Caisse, stocks et pilotage du commerce."],
 ["loyable","LOYABLE","services","Gestion locative et immobilier."],
 ["kiosko","KIOSKO","finance","Gestion des activités de callbox."],
 ["cotiz","COTIZ","finance","Gestion des cotisations."],
 ["campus237","CAMPUS237","education","Services numériques pour les établissements scolaires et les parents."],
 ["jobly","JOBLY","education","Agrégation des opportunités d’emploi en Afrique, accompagnement des talents et recrutement intelligent."],
 ["my-naxa","My NAXA","entreprise","My NAXA vous permet de rejoindre l’écosystème NAXA, de collaborer avec ses équipes et de développer des opportunités de partenariat."],
 ["naxa360","NAXA 360","entreprise","Pilotage commercial, relation client et suivi des performances de vos équipes."],
 ["widemeet","WideMeet","entreprise","Communication et réunions professionnelles."]
].map(([slug,name,sector,description])=>({slug,name,sector,description,release:null}));
export const sectors = [
 ["sante","Santé et pharmacie","Gérer les officines et faciliter l’accès aux services de santé."],
 ["commerce","Commerce et distribution","Gérer les ventes et les stocks."],
 ["restauration","Restauration et hôtellerie","Organiser le service et les établissements."],
 ["services","Services et immobilier","Gérer ses activités et ses locations."],
 ["entreprise","Gestion et sécurité","Organiser le travail et protéger ses activités."],
 ["finance","Finance et services financiers","Suivre les opérations et cotisations."],
 ["education","Éducation et emploi","Accompagner les parcours scolaires et professionnels."]
].map(([slug,name,description])=>({slug,name,description}));
export const normalize = s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function recommend(selected){return products.filter(p=>selected.includes(p.sector));}

export const tariffs={
 "zipple":{source:"docs/apps/zipple/POLITIQUE_COMMERCIALE_ZIPPLE.json",plans:[{name:"ACCESS",monthly:5000,annual:50000},{name:"PREMIUM",monthly:18000,annual:180000}]},
 "kiosko":{source:"01-kiosko-360.md / FAM-020",plans:[{name:"ESSENTIEL",monthly:2000,annual:20000},{name:"PLUS",monthly:2500,annual:25000},{name:"RÉSEAU",monthly:5000,annual:50000},{name:"ENTREPRISE",monthly:15000,annual:150000}]},
 "grillad":{source:"GRD-013 / GRD-014 — docs/DECISIONS.md, 21/11/2026",plans:[{name:"ACCÈS",monthly:2000,annual:24000},{name:"PREMIUM",monthly:6000,annual:60000}]},
 "naxa-security":{source:"NAXA SECURITY V1.1 — 22/11/2026",plans:[{name:"Essentiel",monthly:5000,annual:60000},{name:"Business",monthly:20000,annual:200000},{name:"Professional",monthly:50000,annual:500000}]}
};
export function estimate(choices,period){
 if(!["monthly","annual"].includes(period))throw Error("Invalid period");
 const seen=new Set(),unknown=[],known=[];
 for(const {slug,plan} of choices){
  if(seen.has(slug))throw Error("Duplicate product");
  seen.add(slug);
  const p=products.find(p=>p.slug===slug);
  if(!p)throw Error("Unknown product");
  const t=tariffs[slug]?.plans.find(p=>p.name===plan);
  if(!t||!Number.isInteger(t[period]))unknown.push(slug);else known.push({slug,amount:t[period]});
 }
 const overlapping=seen.has("naxa-hotel")&&seen.has("naxa-security");
 return {known,unknown,overlapping,total:unknown.length||overlapping?null:known.reduce((n,p)=>n+p.amount,0)};
}

export const synonyms={
 naxa:"pharmacie officine médicament santé pharmacy medicine health",
 "naxa-security":"camera surveillance incendie gps pointage security attendance",
 "naxa-hotel":"hôtel chambres hébergement hotel rooms lodging",
 "naxa-services":"pressing coiffure parfumerie laundry salon perfume",
 zipple:"restaurant bar snack cuisine restauration food service",
 grillad:"braise grillades porc poulet poisson brochettes grill barbecue",
 bootik:"boutique supérette poissonnerie boulangerie magasin stock retail shop",
 loyable:"bailleur loyer chambre immobilier rental landlord",
 kiosko:"callbox mobile money kiosque recharge",
 cotiz:"tontine cotisation association contributions savings",
 campus237:"école parent bulletin classement school education",
 jobly:"emploi recrutement candidat job hiring recruitment afrique africa carrière career opportunités opportunities talents",
 "my-naxa":"staff collaborateurs partenaires partenariat ambassadeur rejoindre collaboration opportunities partnership staff team join",
 naxa360:"crm prospection vente commerciale objectifs performance équipe reporting business intelligence sales customer relationship",
 widemeet:"visioconférence réunion traduction video meeting"
};
export function searchProducts(query,sector='all'){const words=normalize(query).split(/\s+/).filter(Boolean);return products.filter(p=>(sector==='all'||p.sector===sector)&&words.every(w=>normalize(p.name+' '+p.description+' '+sectors.find(s=>s.slug===p.sector).name+' '+synonyms[p.slug]).includes(w)));}
export function advise(sectorIds,needs=[],sites=1){
 if(!Number.isSafeInteger(sites)||sites<1||sites>10000)throw Error('Invalid sites');
 if(sectorIds.some(s=>!sectors.some(x=>x.slug===s)))throw Error('Unknown sector');
 const primary=recommend(sectorIds).map(p=>({...p,optional:false}));
 const options={security:'naxa-security',communication:'widemeet',retail:'bootik'};
 for(const need of needs){const slug=options[need];if(!slug)throw Error('Unknown need');if(!primary.some(p=>p.slug===slug))primary.push({...products.find(p=>p.slug===slug),optional:true});}
 return primary;
}

// CAT-04: explicitly documented web entry points, not signed commercial releases.
export const knownWebEntries=Object.freeze({"my-naxa":"https://naxa-control.pages.dev/","loyable":"https://loyable-r0g.pages.dev/","jobly":"https://jobly-c0651.vercel.app/","grillad":"https://grillad.pages.dev/","widemeet":"https://widemeet.pages.dev/"});
