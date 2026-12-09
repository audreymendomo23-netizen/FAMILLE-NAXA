import {eventReservation} from './event-reservation.mjs';
import {commercialDocument} from './commercial-document.mjs';
// §25.8: compose the existing capacity and fiscal quotation policies; no booking confirmed.
export function eventQuote({venue,actor,request,existing,document,policy,financeActor,now}={}){
 const fail=reason=>({status:'review_required',reason});
 const reservation=eventReservation({venue,actor,request,existing,online:true});
 if(reservation.status!=='ready_for_server_transaction')return fail(reservation.reason??'VENUE_REVIEW');
 if(document?.kind!=='quote'||document.organizationId!==venue.organizationId||document.siteId!==venue.siteId||document.customerRef!==request.customerRef||!Array.isArray(document.lines)||!document.lines.some(l=>l?.descriptionRef===venue.id))return fail('QUOTE_SCOPE');
 const quote=commercialDocument({document,policy,actor:financeActor,now});
 if(quote.status!=='ready_for_server_document_review')return fail(quote.reason);
 return {status:'ready_for_atomic_server_review',reservation,quote,confirmed:false,contractSigned:false};
}
