// Presentation only: every published item stays reachable; no changes to prices or cart.
export function menuCategories(items){
 return [...new Set(items.map(i=>typeof i.category==="string"?i.category.trim():"").filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
}
export function visibleMenuItems(items,search,category){
 const query=search.trim().toLocaleLowerCase("fr");
 return items.filter(i=>(!category||i.category?.trim()===category)&&[i.name,i.category,i.subcategory,i.variant].map(v=>String(v??"")).join(" ").toLocaleLowerCase("fr").includes(query));
}

// Presentation only. Exact category/subcategory labels, never guess from a product name.
const normalize=value=>String(value??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const families={
 cold:["bieres","biere","beer","beers","sodas","soda","boissons gazeuses","eaux","eau","eau minerale","boissons maltees","boissons energetisantes","soft drinks","water"],
 spirits:["spiritueux","whisky","whiskies","whiskey","cognac","rhum","vodka","gin","liqueurs","spirits"],
 wine:["vin","vins","vin rouge","vins rouges","vin blanc","vins blancs","vin rose","vins roses","champagne","champagnes","effervescents","vins et champagnes","wine","wines","sparkling wine"],
 juice:["jus","jus naturels","jus naturel","jus frais","jus de fruits","jus maison","cocktails sans alcool","mocktails","fresh juices","juice","juices"],
 other:["boisson","boissons","drinks","beverages","cocktails","bar","boissons alcoolisees","boissons non alcoolisees"]
};
export function beverageFamily(item){
 for(const value of [item.subcategory,item.category]){
  const key=normalize(value);
  for(const [family,labels] of Object.entries(families))if(labels.includes(key)&&family!=="other")return family;
 }
 return item.post==="bar"||[item.category,item.subcategory].some(v=>families.other.includes(normalize(v)))?"other":null;
}
export function isGrillItem(item){return !beverageFamily(item)&&[item.category,item.subcategory].some(v=>["grillade","grillades","braise","braises","grillades et braises","grill","barbecue","soya","grilled food"].includes(normalize(v)))}
const saladLabels=["salade","salades","salades classiques","salade classique","salades composees","salade composee","salade verte","salades vertes","crudites","salade de fruits","salades de fruits","salad","salads","mixed salad","green salad","fruit salad","fruit salads"];
export function isSaladItem(item){return !beverageFamily(item)&&["kitchen","snack"].includes(item.post)&&[item.category,item.subcategory].some(v=>saladLabels.includes(normalize(v)))}
export function isSnackItem(item){return item.post==="snack"&&!beverageFamily(item)&&!isGrillItem(item)&&!isSaladItem(item)}
export function diningUniverses(items,space){
 const result=["all"];
 if(space==="restaurant"&&items.some(i=>i.post==="kitchen"&&!beverageFamily(i)))result.push("kitchen");
 if(["restaurant","snack_bar"].includes(space)&&items.some(isGrillItem))result.push("grill");
 if(space==="snack_bar"&&items.some(isSnackItem))result.push("snack");
 if(["restaurant","snack_bar"].includes(space)&&items.some(isSaladItem))result.push("salad");
 if(["restaurant","snack_bar"].includes(space)&&items.some(i=>beverageFamily(i)))result.push("bar");
 return result;
}
export function diningUniverseItems(items,space,universe){
 if(!diningUniverses(items,space).includes(universe)||universe==="all")return items;
 if(universe==="bar")return items.filter(i=>beverageFamily(i));
 if(universe==="grill")return items.filter(isGrillItem);
 if(universe==="snack")return items.filter(isSnackItem);
 if(universe==="salad")return items.filter(isSaladItem);
 return items.filter(i=>i.post==="kitchen"&&!beverageFamily(i));
}
export function beverageFamilies(items){return ["cold","juice","wine","spirits","other"].filter(f=>items.some(i=>beverageFamily(i)===f))}
