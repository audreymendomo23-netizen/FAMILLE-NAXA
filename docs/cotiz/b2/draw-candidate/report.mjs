// Reuse COTIZ's existing PDF renderer, no external service or PII.
import {pdfBytes} from '../candidat-2026-11-29/pdf-export.mjs';
import {verifyCertificate,sha,roundTime} from './protocol.mjs';
import QRCode from 'qrcode';
export async function exportDocuments(proof,trust,retainedCommitment){
 const v=await verifyCertificate(proof,trust,retainedCommitment);
 const {manifest:m,commitment,approvals}=proof.receipt;
 const data=new TextEncoder().encode(JSON.stringify(proof,null,2)+'\n');
 const fingerprint=sha(data),qrPayload='COTIZ-DRAW-v1:'+m.cycle+':'+commitment+':'+fingerprint;
 const qr=await QRCode.toBuffer(qrPayload,{type:'png',errorCorrectionLevel:'M',width:360,margin:4});
 const header=['COTIZ DRAW - CANDIDAT / NON OFFICIEL','Cycle : '+m.cycle,'Groupe pseudonyme : '+m.group,'Protocole : '+m.version,'Reglement SHA-256 : '+m.rulesHash,'Registre eligibilite SHA-256 : '+m.trustHash,'Engagement : '+commitment,'Tour balise : '+m.round,'Date balise UTC : '+new Date(roundTime(m.round)).toISOString(),'Gel UTC : '+new Date(m.frozenAt).toISOString(),'Chaine drand : '+m.chain,'Aleatoire : '+proof.beacon.randomness,'Signature BLS : '+proof.beacon.signature,'Signature precedente : '+proof.beacon.previous_signature,'SHA-256 fichier preuve JSON : '+fingerprint,'Contenu QR de verification (image jointe) : '+qrPayload,'Verification cryptographique : valide','Engagement conserve : '+(v.retainedCommitmentMatches?'correspond':'non fourni'),'Anterieur au tirage par horloge independante : NON PROUVE','Ce document ne certifie aucune remise de fonds.'];
 const approved=approvals.flatMap(a=>['Approbation '+a.role+' : '+a.actor,new Date(a.at).toISOString(),'Signature Ed25519 / P-256 : '+a.signature]);
 const lines=proof.order.map((e,i)=>String(i+1)+'. '+e[0]+' / part '+e[1]);
 return [
  {name:'cotiz_draw_preuve_'+m.cycle+'.json',bytes:data},
  {name:'cotiz_draw_pv_'+m.cycle+'.pdf',bytes:pdfBytes('Proces-verbal du tirage', [...header,...approved,'Ordre des beneficiaires :',...lines])},
  {name:'cotiz_draw_certificat_'+m.cycle+'.pdf',bytes:pdfBytes('Certificat de verification du tirage',[...header,'Parties : '+m.entries.length,'Consulter le JSON joint et les cles publiques de confiance pour reproduire le resultat.'])},
  {name:'cotiz_draw_qr_'+m.cycle+'.png',bytes:qr}
 ];
}
