// Reports use the same authorized normalized preview as CSV, never the raw catalog.
import {pdfBytes} from './report-pdf-engine.mjs';
import {describeMetric} from '../bi/cockpit-model.mjs';
export function reportPdf(cockpit,profile){
 const visible=cockpit.rows.filter(r=>r.status!=='FORBIDDEN'),status=visible.length===cockpit.rows.length&&cockpit.status==='OK'?'OK':'PARTIAL';
 const lines=['Profil : '+profile,'Date de reference UTC : '+cockpit.asOf,'Etat : '+status,'Lectures independantes, non un instantane atomique.','Indicateurs exclus : '+(cockpit.rows.length-visible.length),'','Indicateurs autorises :'];
 for(const r of visible){lines.push(r.label+' | '+r.type+' | '+r.status,r.status==='OK'?describeMetric(r)+' | politique '+r.policyId+' v'+r.policyVersion:'Donnees non disponibles','')}
 lines.push('Copie locale : une revocation ulterieure ne rappelle pas ce fichier.');
 const bytes=pdfBytes('NAXA 360 - Rapport commercial',lines);
 return {status,asOf:cockpit.asOf,consistency:cockpit.consistency,rowCount:visible.length,excludedCount:cockpit.rows.length-visible.length,format:'application/pdf',base64:Buffer.from(bytes).toString('base64')};
}
