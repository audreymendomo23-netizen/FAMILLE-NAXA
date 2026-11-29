// Public editorial catalogue. Availability and release URLs must be separately verified.
export const products = [
 ["naxa","NAXA","entreprise","Organiser et piloter son entreprise."],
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
 ["jobly","JOBLY","education","Emploi et recrutement."],
 ["widemeet","WideMeet","entreprise","Communication et réunions professionnelles."]
].map(([slug,name,sector,description])=>({slug,name,sector,description,release:null}));
export const sectors = [
 ["commerce","Commerce et distribution","Gérer les ventes et les stocks."],
 ["restauration","Restauration et hôtellerie","Organiser le service et les établissements."],
 ["services","Services et immobilier","Gérer ses activités et ses locations."],
 ["entreprise","Gestion et sécurité","Organiser le travail et protéger ses activités."],
 ["finance","Finance et services financiers","Suivre les opérations et cotisations."],
 ["education","Éducation et emploi","Accompagner les parcours scolaires et professionnels."]
].map(([slug,name,description])=>({slug,name,description}));
export const normalize = s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function recommend(selected){return products.filter(p=>selected.includes(p.sector));}
