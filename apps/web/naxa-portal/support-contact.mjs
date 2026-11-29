// Corporate NAXA support only; do not silently route to the pharmacy product.
import {products} from './catalogue.mjs';
export const CENTRAL_SUPPORT_EMAIL='support@naxa.cm';
export function supportMailto(slug,message,lang='fr'){
 const p=products.find(p=>p.slug===slug);
 if(!p&&slug!=='general')throw Error('Invalid product');
 const body=String(message??'').trim();
 if(!body||body.length>2000)throw Error('Invalid message');
 const subject=(lang==='en'?'Support enquiry':'Demande d’assistance')+' — '+(p?.name??(lang==='en'?'Other enquiry':'Autre demande'));
 return 'mailto:'+CENTRAL_SUPPORT_EMAIL+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
