// CDC §24.1-6: abonnement unique mensuel, aucune offre annuelle.
// Input from verified opening-cycle inventory; no settlement, invoice or entitlement.
export function hotelLicence({rooms,restaurant,hotelCount=1}={}) {
 if(!Number.isSafeInteger(rooms)||rooms<1||typeof restaurant!=='boolean'||!Number.isSafeInteger(hotelCount)||hotelCount<1)throw Error('INVALID_INVENTORY');
 const base={rooms,restaurant,hotelCount,period:'monthly',currency:'XAF'};
 if(rooms>=50||hotelCount>1)return {...base,status:'negotiated_quote_required',monthly:null};
 const monthly=restaurant?(rooms<=10?2000*rooms:rooms<=20?Math.min(24000,Math.max(20000,1500*rooms)):rooms<=30?Math.min(25000,Math.max(24000,1000*rooms)):26000):(rooms<=10?1500*rooms:rooms<=20?Math.max(15000,1000*rooms):rooms<=30?Math.max(20000,800*rooms):Math.max(24000,500*rooms));
 return {...base,status:'public_quote',monthly};
}
