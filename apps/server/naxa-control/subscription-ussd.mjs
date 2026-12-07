// Server-only: destination and quote must be resolved from trusted storage.
const products=new Set(['zipple','loyable','grillad','bootik','naxa-services']);
export function subscriptionUssd({quote,destination,now=Date.now()}){
 if(!quote||!products.has(quote.product)||!['access','premium'].includes(quote.tier)||!['monthly','annual'].includes(quote.period)||!Number.isSafeInteger(quote.amountFcfa)||quote.amountFcfa<=0||quote.currency!=='XAF'||quote.status!=='pending'||!Number.isFinite(now)||!Number.isFinite(Date.parse(quote.expiresAt))||Date.parse(quote.expiresAt)<=now)throw Error('INVALID_QUOTE');
 if(!destination||destination.enabled!==true||!destination.id||quote.destinationId!==destination.id||quote.provider!==destination.provider||!/^\d{6}$/.test(destination.merchantCode))throw Error('DESTINATION_UNAVAILABLE');
 let code,requiresMerchantEntry;
 switch(destination.provider){
 case 'mtn_momo':code='*126*4*'+destination.merchantCode+'*'+quote.amountFcfa+'#';requiresMerchantEntry=false;break;
 case 'orange_money':code='#150*47#';requiresMerchantEntry=true;break;
 default:throw Error('UNSUPPORTED_PROVIDER');
 }
 return Object.freeze({dialUri:'tel:'+code.replaceAll('#','%23'),requiresMerchantEntry,amountFcfa:quote.amountFcfa,provider:destination.provider,paymentConfirmed:false});
}
