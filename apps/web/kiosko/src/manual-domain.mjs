import {packagePrice,validateMonthlyPrice} from './recovered/billing-core.mjs';
export function createDemo(){return {sites:[{id:'A',cash:50000,float:{OM:50000,MTN:50000},pos:0,open:false},{id:'B',cash:30000,float:{OM:25000,MTN:25000},pos:0,open:false}],items:[{id:'P1',name:'Câble USB',price:2000,cost:1200,stock:{A:10,B:5}}],credits:[],staff:[],suppliers:[],requests:[],tickets:[],referrals:[],journal:[]}}

export function command(state,c,preview){
 const fail=code=>({ok:false,code,state}),safe=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>safe(n)&&n>0, id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x),name=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=100&&!/[\r\n]/.test(x);
 if(!c||!id(c.id)||!id(c.site)||!id(c.actor)||!Number.isSafeInteger(c.at)||c.at<=0)return fail('INVALID_COMMAND');
 if(state.journal.some(e=>e.id===c.id))return fail('DUPLICATE');
 const n=JSON.parse(JSON.stringify(state)),s=n.sites.find(v=>v.id===c.site);if(!s)return fail('UNKNOWN_SITE');
 const e={id:c.id,site:c.site,actor:c.actor,at:c.at,kind:c.kind,source:'manual',status:'recorded_unverified'},find=(a,k)=>a.find(x=>x.id===k);
 switch(c.kind){
 case 'open':if(s.open)return fail('ALREADY_OPEN');s.open=true;break;
 case 'close':if(!s.open||!safe(c.amount))return fail('INVALID_CLOSE');e.counted=c.amount;e.expected=s.cash;e.variance=c.amount-s.cash;s.open=false;break;
 case 'deposit':case 'withdrawal':case 'supply':{if(!s.open||!Object.hasOwn(s.float,c.network)||!pos(c.amount))return fail('INVALID_OPERATION');const r=preview({cash:s.cash,float:s.float[c.network]},{kind:c.kind==='supply'?'withdrawal':c.kind,amount:c.amount});if(r.status!=='preview')return fail(r.status);s.cash=r.cash;s.float[c.network]=r.float;e.amount=c.amount;e.network=c.network;break}
 case 'expense':case 'commission':{if(!s.open||!pos(c.amount)||!name(c.note))return fail('INVALID_OPERATION');const v=s.cash+(c.kind==='expense'?-c.amount:c.amount);if(!safe(v))return fail('INSUFFICIENT_OR_OVERFLOW');s.cash=v;e.amount=c.amount;e.note=c.note;break}
 case 'item':if(!id(c.item)||find(n.items,c.item)||!name(c.note)||!pos(c.amount)||!safe(c.cost))return fail('INVALID_ITEM');n.items.push({id:c.item,name:c.note,price:c.amount,cost:c.cost,stock:{}});break;
 case 'supplier':if(!name(c.note))return fail('INVALID_NAME');n.suppliers.push({id:c.id,site:c.site,name:c.note});break;
 case 'receive':case 'sale':{const p=find(n.items,c.item);if(!p||!pos(c.amount))return fail('INVALID_ITEM');const q=p.stock[c.site]??0;if(c.kind==='receive'){if(!n.suppliers.some(x=>x.id===c.ref&&x.site===c.site)||!safe(q+c.amount))return fail('INVALID_RECEIPT');p.stock[c.site]=q+c.amount;}else{if(!s.open||q<c.amount)return fail('INSUFFICIENT_STOCK_OR_SHIFT');const total=p.price*c.amount,cost=p.cost*c.amount;if(!safe(total)||!safe(cost)||!safe(s.pos+total))return fail('OVERFLOW');p.stock[c.site]=q-c.amount;s.pos+=total;e.amount=total;e.cost=cost;}e.item=p.id;e.quantity=c.amount;break}
 case 'credit':if(!name(c.note)||!pos(c.amount))return fail('INVALID_CREDIT');n.credits.push({id:c.id,site:c.site,name:c.note,balance:c.amount});break;
 case 'repay':{const p=find(n.credits,c.ref);if(!p||p.site!==c.site||!pos(c.amount)||c.amount>p.balance)return fail('INVALID_REPAYMENT');p.balance-=c.amount;e.amount=c.amount;e.credit=p.id;break}
 case 'staff':if(!name(c.note))return fail('INVALID_NAME');n.staff.push({id:c.id,site:c.site,name:c.note,present:false});break;
 case 'in':case 'out':{const p=find(n.staff,c.ref);if(!p||p.site!==c.site||p.present===(c.kind==='in')||(p.lastAt&&c.at<p.lastAt))return fail('INVALID_ATTENDANCE');p.present=c.kind==='in';p.lastAt=c.at;e.staff=p.id;break}
 case 'request':if(!Object.hasOwn(s.float,c.network)||!pos(c.amount)||!n.sites.some(v=>v.id===c.target&&v.id!==c.site))return fail('INVALID_REQUEST');n.requests.push({id:c.id,site:c.site,target:c.target,network:c.network,amount:c.amount,status:'requested'});break;
 case 'ticket':case 'referral':if(!name(c.note))return fail('INVALID_TEXT');n[c.kind==='ticket'?'tickets':'referrals'].push({id:c.id,site:c.site,name:c.note,status:c.kind==='ticket'?'draft_local':'pending_verification'});break;
 default:return fail('UNSUPPORTED');
 }n.journal.push(e);return {ok:true,state:n}
}

export function report(state,site){const s=state.sites.find(x=>x.id===site);if(!s)throw Error('UNKNOWN_SITE');const j=state.journal.filter(x=>x.site===site),sum=(kind,key='amount')=>j.filter(x=>x.kind===kind).reduce((a,x)=>{const n=a+x[key];if(!Number.isSafeInteger(n))throw Error('OVERFLOW');return n},0);const revenue=sum('sale'),commission=sum('commission'),expense=sum('expense'),cost=sum('sale','cost'),margin=revenue+commission-expense-cost;if(!Number.isSafeInteger(margin))throw Error('OVERFLOW');return {revenue,commission,expense,cost,margin,alerts:Object.keys(s.float).filter(k=>s.float[k]<10000),journal:j}}

export function quote(plan,months){const prices={ESSENTIEL:2000,PLUS:2500,RESEAU:5000,ENTREPRISE:15000};if(!Object.hasOwn(prices,plan)||![1,12].includes(months))throw Error('INVALID_PLAN');return months===1?validateMonthlyPrice(prices[plan]):packagePrice(prices[plan],12)}