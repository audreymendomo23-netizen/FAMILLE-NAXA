import {parentAccess} from './parent-access.mjs';
// §47.15: menu for tomorrow, official school feed, versioned update and scoped notices.
// Explicit allowlist, never medical/student details in a public menu.
export function canteenMenuPublication({menu,prior,actor,recipients,schoolToday,now}={}){
 const fail=reason=>({status:'review_required',reason}),id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(Date.parse(x+'T00:00:00Z')).toISOString().slice(0,10)===x;
 if(!menu||!id(menu.id)||!id(menu.schoolId)||!id(menu.officialGroupId)||!day(schoolToday)||!day(menu.serviceDate)||new Date(Date.parse(schoolToday+'T00:00:00Z')+86400000).toISOString().slice(0,10)!==menu.serviceDate||!actor||!id(actor.id)||actor.schoolId!==menu.schoolId||!['director','canteen_manager'].includes(actor.role)||actor.officialGroupId!==menu.officialGroupId||actor.verified!==true||!Number.isSafeInteger(now)||now<0||!Array.isArray(menu.items)||!menu.items.length||!Array.isArray(recipients)||!Number.isSafeInteger(menu.expectedVersion)||menu.expectedVersion<0||menu.expectedVersion>=Number.MAX_SAFE_INTEGER)return fail('SCOPE_OR_DATE');
 if(prior?(prior.id!==menu.id||prior.schoolId!==menu.schoolId||prior.serviceDate!==menu.serviceDate||prior.officialGroupId!==menu.officialGroupId||prior.version!==menu.expectedVersion):menu.expectedVersion!==0)return fail('VERSION');
 const items=[],seen=new Set();
 for(const item of menu.items){if(!item||!id(item.id)||seen.has(item.id)||!id(item.label)||item.label.length>160||!Array.isArray(item.ingredients)||!item.ingredients.length||item.ingredients.some(x=>!id(x)||x.length>80)||Object.keys(item).some(k=>!['id','label','ingredients'].includes(k)))return fail('MENU_ITEM');seen.add(item.id);items.push({id:item.id,label:item.label,ingredients:[...item.ingredients]})}
 const version=menu.expectedVersion+1,notices=new Map();
 for(const r of recipients){if(!r||!id(r.parentId)||r.context?.parentId!==r.parentId||r.child?.schoolId!==menu.schoolId||!parentAccess(r.context,'canteen',r.child,now))continue;notices.set(r.parentId,{recipientId:r.parentId,dedupeKey:menu.id+':'+version+':'+r.parentId,template:prior?'canteen_menu_changed':'canteen_menu_published',lockScreenText:'Nouvelle information disponible dans CAMPUS237.'})}
 return {status:'ready_for_atomic_server_transaction',post:{id:menu.id,schoolId:menu.schoolId,groupId:menu.officialGroupId,serviceDate:menu.serviceDate,version,items},notices:[...notices.values()],published:false,deliveryConfirmed:false};
}
