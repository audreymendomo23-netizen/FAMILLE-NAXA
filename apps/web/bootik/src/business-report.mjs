// BOOTIK adapter: report only server-confirmed scoped values. No inferred revenue, cash or net profit.
export function businessReportRows(o,siteName,activityName){
 if(!o||!['retailer','distributor'].includes(o.universe)||![1,7,30].includes(o.days)||typeof o.as_of!=='string'||!Array.isArray(o.replenishment))throw Error('INVALID_REPORT');
 const money=v=>v===null?'Indéterminé (coûts manquants)':String(v)+' FCFA';
 return [
 ['BOOTIK — Rapport de pilotage indicatif'],['Univers',o.universe==='retailer'?'Détaillants':'Distributeurs'],['Site',siteName],['Activité',activityName],['Arrêté serveur',o.as_of],['Période',o.days+' jour(s) — Africa/Douala'],
 ['Ventes enregistrées',money(o.revenue_fcfa)],['Lignes de vente',String(o.sales_lines)],['Coût des ventes',money(o.cost_fcfa)],['Marge brute',money(o.gross_margin_fcfa)],['Lignes sans coût',String(o.missing_cost_lines)],['Commandes ouvertes',String(o.open_purchase_orders)],['Dette fournisseurs',money(o.supplier_payable_fcfa)],['Alertes de stock',String(o.low_stock_count)],
 ['SKU','Article','Unité','Disponible','En commande','Suggestion'],...o.replenishment.map(x=>[x.sku,x.name,x.unit,String(x.available),String(x.open_purchase_quantity),String(x.suggested_quantity)]),
 ['200 premières alertes au maximum. Suggestion indicative, aucun achat automatique.'],['Hors charges et retours non raccordés ; ne vaut ni solde de caisse ni clôture comptable.']
 ];
}
export const businessReportLines=rows=>rows.map(r=>r.join(' | '));
