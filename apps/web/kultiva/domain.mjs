export const tabs = ['today','farm','market','assistant'];
export function route(hash){const r=hash.replace(/^#/,''); return tabs.includes(r)?r:'today';}
export function makeTask(title,id,createdAt){const value=String(title).trim();if(!value||value.length>120)throw new Error('Libellé invalide');if(!id||!createdAt)throw new Error('Identifiant/date manquants');return {id,title:value,completed:false,createdAt};}
export function toggleTask(tasks,id){return tasks.map(t=>t.id===id?{...t,completed:!t.completed}:t);}
export function pending(tasks){return tasks.filter(t=>!t.completed).length;}
