// A quote is an external-payment instruction, never a proof of debit or credit.
export function quoteState(quote,pending,channel,now=Date.now()){
 if(!quote||quote.status!=='pending'||!Number.isFinite(Date.parse(quote.expires_at))||Date.parse(quote.expires_at)<=now)return 'non_payable';
 if(!['mtn_momo','orange_money'].includes(channel)||quote.channel!==channel)return 'channel_mismatch';
 const amount=Number(pending?.amount);
 if(![2000,24000,6000,60000].includes(amount)||quote.amount!==amount)return 'amount_mismatch';
 if(typeof quote.intent!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(quote.intent))return 'non_payable';
 if(typeof quote.destination?.beneficiary!=='string'||!quote.destination.beneficiary.trim()||typeof quote.destination?.reference!=='string'||!quote.destination.reference.trim())return 'destination_missing';
 return 'ready';
}
