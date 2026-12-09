// Editorial references only. No API aggregation, copying or licence assertion.
export const references=[
 {id:'fao-cassava',title:'Manioc : écoles pratiques d’agriculture',topic:'manioc',type:'guide',publisher:'FAO',url:'https://www.fao.org/agriculture/crops/publications/detail/en/item/276045/icode/3/?no_cache=1'},
 {id:'fao-ffs',title:'Méthodologie des écoles pratiques',topic:'formation',type:'guide',publisher:'FAO',url:'https://www.fao.org/sustainable-food-value-chains/training-and-learning-center/details-materials/fr/c/276309/'},
 {id:'fao-ipm',title:'Écoles pratiques et lutte intégrée',topic:'santé végétale',type:'portal',publisher:'FAO',url:'https://www.fao.org/pest-and-pesticide-management/pesticide-risk-reduction/ffs/en/'},
 {id:'iita-cassava',title:'Identification des maladies et ravageurs du manioc',topic:'manioc',type:'guide',publisher:'IITA / CGIAR',url:'https://cgspace.cgiar.org/items/9193bc12-28d2-4ed6-928d-097a72bbf690'},
 {id:'iita-nuru',title:'PlantVillage Nuru : outil de diagnostic',topic:'santé végétale',type:'portal',publisher:'IITA',url:'https://iita.org/digital-tool/plantvillage-nuru/'},
 {id:'access-series',title:'Séries vidéo agricoles',topic:'formation',type:'portal',publisher:'Access Agriculture',url:'https://www.accessagriculture.org/video-series'},
 {id:'fao-course',title:'Mise en œuvre des écoles pratiques',topic:'formation',type:'course',publisher:'FAO',url:'https://elearning.fao.org/course/view.php?id=776&lang=en'},
 {id:'yt-JyiMD6Q0fU8',title:'Cultiver le manioc sur terrain en pente (anglais)',topic:'manioc',type:'video',publisher:'CIAT / Agro-Insight (description de la vidéo)',url:'https://www.youtube.com/watch?v=JyiMD6Q0fU8'}
,
 {id:'yt-pPOHRpxCM7M',title:'Multiplication rapide du manioc, partie 2 (sous-titres français)',topic:'manioc',type:'video',publisher:'IITA Videos',url:'https://www.youtube.com/watch?v=pPOHRpxCM7M'},
 {id:'yt-fG433qvH1T8',title:'Farm Smart with Cassava: Practical Skills for Bigger Yields',topic:'manioc',type:'video',publisher:'Radio IITA Cassava Farmers Outreach (description)',url:'https://www.youtube.com/watch?v=fG433qvH1T8'}
,
 {id:'yt-c7T-w0uZYlk',title:'Plantation du manioc : pratiques de production (anglais)',topic:'manioc',type:'video',publisher:'IITA Videos',url:'https://www.youtube.com/watch?v=c7T-w0uZYlk'},
 {id:'yt-pEAm68jypzg',title:'Collecte des eaux de pluie : retour d’expérience des écoles pratiques en Syrie',topic:'irrigation',type:'video',publisher:'FAO',url:'https://www.youtube.com/watch?v=pEAm68jypzg'},
 {id:'nuru-evaluation',title:'Évaluation de PlantVillage Nuru sur les symptômes foliaires du manioc',topic:'santé végétale',type:'study',publisher:'PubMed / article scientifique',url:'https://pubmed.ncbi.nlm.nih.gov/33391304/'}
].map(x=>Object.freeze({...x,checkedOn:'2026-12-09',rights:'link_only',offlineAllowed:false,review:'source_identified_not_agronomic_validation'}));
const nextSteps=[
 ['Préciser vos objectifs et le temps disponible','Noter vos contraintes et compétences'],
 ['Identifier les acheteurs et comparer les débouchés','Recueillir des prix datés, sans promesse de vente'],
 ['Comparer location, achat et partenariat','Visiter et faire vérifier les documents par les autorités compétentes'],
 ['Évaluer accès à l’eau et conditions du sol','Demander un avis technique si les mesures manquent'],
 ['Comparer les filières compatibles','Retenir une hypothèse à tester'],
 ['Lister dépenses, trésorerie et imprévus','Simuler sans engagement financier'],
 ['Préparer approvisionnement et calendrier','Vérifier les ressources disponibles'],
 ['Démarrer avec un protocole adapté','Consigner la date et les conditions'],
 ['Observer, planifier et demander conseil','Consigner les anomalies'],
 ['Préparer qualité, récolte et stockage','Enregistrer les quantités réelles'],
 ['Comparer les offres et preuves de paiement','Ne pas confondre livraison et encaissement'],
 ['Évaluer les résultats et préparer le cycle suivant','Comparer aux hypothèses initiales']
];
export function coachNext(project){
 if(!project||!Number.isInteger(project.stage)||project.stage<0||project.stage>=nextSteps.length)return null;
 return {stage:project.stage,actions:nextSteps[project.stage],requiresHumanDecision:true,landWarning:project.land==='none'&&project.stage<=2,budgetWarning:project.budgetXaf===0,mode:'deterministic_guidance',sources:references.filter(x=>x.topic==='formation').map(x=>x.id)};
}
export function searchReferences(q=''){const v=String(q).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return references.filter(x=>(x.title+' '+x.topic+' '+x.publisher).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(v))}

export function coachReply(project,question){
 const next=coachNext(project);if(!next||typeof question!=='string'||!question.trim()||question.length>500)return null;
 const q=question.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const topic=/terrain|foncier|location|louer/.test(q)?'land':/budget|argent|financ|cout/.test(q)?'budget':/maladie|ravageur|symptome/.test(q)?'health':/cours|apprendre|formation|video/.test(q)?'learning':'stage';
 const answers={land:'Comparer les options et demander une vérification foncière indépendante. Aucun terrain ne sera acquis automatiquement.',budget:'Lister vos coûts et comparer des scénarios avant tout engagement. Le budget déclaré ne garantit pas la rentabilité.',health:'Consigner les symptômes et solliciter un spécialiste. Aucun diagnostic automatique disponible.',learning:'Consulter les références éditoriales et noter les compétences à acquérir.',stage:next.actions.join(' ; ')};
 return {topic,answer:answers[topic],sourceIds:topic==='health'?references.filter(x=>x.topic==='santé végétale').map(x=>x.id):next.sources,mode:'guided_rules',requiresHumanDecision:true,generatedByLLM:false};
}
export function symptomOrientation({crop,organs,symptoms,severity}={}){
 if(typeof crop!=='string'||!crop.trim()||!Array.isArray(organs)||!organs.length||organs.some(x=>!['leaf','stem','root','fruit','whole'].includes(x))||typeof symptoms!=='string'||!symptoms.trim()||!Number.isSafeInteger(severity)||severity<0||severity>5)return null;
 return {status:'abstain',diagnosis:null,sourceIds:references.filter(x=>x.topic==='santé végétale'||x.topic===crop.trim().toLowerCase()).map(x=>x.id),next:severity>=4?'Demander un avis qualifié rapidement.':'Documenter les observations et suivre leur évolution.',prescription:null};
}
