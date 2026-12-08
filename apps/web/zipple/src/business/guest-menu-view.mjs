// Presentation only: every published item stays reachable; no changes to prices or cart.
export function menuCategories(items){
 return [...new Set(items.map(i=>typeof i.category==="string"?i.category.trim():"").filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
}
export function visibleMenuItems(items,search,category){
 const query=search.trim().toLocaleLowerCase("fr");
 return items.filter(i=>(!category||i.category?.trim()===category)&&[i.name,i.category,i.subcategory,i.variant].map(v=>String(v??"")).join(" ").toLocaleLowerCase("fr").includes(query));
}
