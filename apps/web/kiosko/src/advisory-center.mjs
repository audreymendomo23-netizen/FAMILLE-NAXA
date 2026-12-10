// Same scoped aggregates as the existing KIOSKO reports; deterministic, no external model.
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
export const advisoryRules=Object.freeze({
 thresholds_missing:['Configurer les seuils de trésorerie.','Aucun seuil enregistré : impossible d’évaluer les besoins de réapprovisionnement.'],
 cash_low:['Vérifier les espèces disponibles.','Le solde déclaré est inférieur au seuil configuré.'],
 om_low:['Examiner le float Orange Money.','Le float déclaré est inférieur au seuil configuré.'],
 mtn_low:['Examiner le float MTN MoMo.','Le float déclaré est inférieur au seuil configuré.'],
 credit_outstanding:['Examiner les créances et les échéances clients.','Le registre des crédits présente un solde restant dû.'],
 no_sales:['Vérifier les ventes de la période.','Aucune ligne de vente déclarée pour la période consultée.'],
 cost_missing:['Compléter les coûts d’achat avant toute décision de marge.','Les coûts des ventes sont insuffisamment renseignés.'],
 negative_margin:['Examiner les coûts et prix de vente.','La marge brute déclarative de la période est négative.'],
 profit_unconfirmed:['Rapprocher les règlements et les coûts avant de décider.','Les chiffres sont déclaratifs ; aucun bénéfice ni paiement opérateur n’est certifié.']
});
export async function readAdvice(s,invoke){
 if(![s.orgId,s.appId,s.siteId,s.userId].every(uuid)||typeof invoke!=='function')throw Error('INVALID_SCOPE');
 const r=await invoke('advisor_snapshot',{p_org:s.orgId,p_app:s.appId,p_site:s.siteId});
 if(r?.org_id!==s.orgId||r.app_id!==s.appId||r.site_id!==s.siteId||r.actor!==s.userId||r.basis!=='declared_unverified'||r.mode!=='deterministic_read_only'||r.external_model!==false||r.payment_authority!==false||r.balance_authority!==false||r.rights_authority!==false||!day(r.period_from)||!day(r.period_to)||r.period_from>r.period_to||!Array.isArray(r.signals)||r.signals.length>Object.keys(advisoryRules).length||new Set(r.signals).size!==r.signals.length||!r.signals.includes('profit_unconfirmed')||r.signals.some(x=>typeof x!=='string'||!Object.hasOwn(advisoryRules,x)))throw Error('INVALID_ADVICE');
 return {from:r.period_from,to:r.period_to,rows:r.signals.map(code=>({code,action:advisoryRules[code][0],reason:advisoryRules[code][1]}))};
}
