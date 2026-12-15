import test from 'node:test';import assert from 'node:assert/strict';import {publishedGroups,selectedSku,basketStillAvailable,variantFacets,variantMatches,variantOrderLine,publishedSupplements,qrGarnishLines,mergeQrGarnishComposition} from './grill-builder.mjs';
const items=[{id:'a',name:'Tilapia braisé',family:'Poisson',price:2500,available:true},{id:'b',name:'Capitaine',family:'Poisson',price:4500,available:false},{id:'c',name:'Œufs frits',family:'Omelettes',price:500,available:true}];
test('only published vendor SKUs, no invented preparation or price',()=>{const g=publishedGroups(items,'Poisson');assert.equal(g[0].options.length,2);assert.equal(g[0].options[0].delta_xaf,2500);assert.equal(selectedSku(g,{sku:'b'}),null);assert.equal(selectedSku(g,{sku:'c'}),null);assert.equal(selectedSku(g,{sku:'a'}),'a');assert.deepEqual(publishedGroups(items,'Porc'),[])});
test('stale or unavailable basket blocks confirmation',()=>{assert.equal(basketStillAvailable(items,{a:2}),true);assert.equal(basketStillAvailable(items,{b:1}),false);assert.equal(basketStillAvailable(items,{missing:1}),false);assert.equal(basketStillAvailable(items,{a:1001}),false)});

test('facets only allow combinations with available real SKU and exact revisions',()=>{const rows=[{id:'a',family:'Poisson',price:2500,available:true,variant_revision:2,attributes:{type:'Tilapia',cuisson:'Braisé'}},{id:'b',family:'Poisson',price:4500,available:false,variant_revision:1,attributes:{type:'Capitaine',cuisson:'Frit'}},{id:'c',family:'Poisson',price:2200,available:true,variant_revision:1,attributes:{type:'Maquereau',cuisson:'Frit'}}];const g=variantFacets(rows,'Poisson',{cuisson:'Frit'}).find(x=>x.key==='type');assert.equal(g.options.find(x=>x.value==='Tilapia').available,false);assert.equal(g.options.find(x=>x.value==='Capitaine').available,false);assert.equal(g.options.find(x=>x.value==='Maquereau').available,true);assert.equal(variantMatches(rows[0],{type:'Tilapia',cuisson:'Frit'}),false);assert.deepEqual(variantOrderLine(rows[0],2),{item:'a',qty:2,variant_revision:2,attributes:{type:'Tilapia',cuisson:'Braisé'}});assert.deepEqual(variantOrderLine({id:'old'},1),{item:'old',qty:1})});

test('independent supplements keep vendor price, availability and independent order line',()=>{const rows=[...items,{id:'d',name:'Plantain',family:'Accompagnements',price:500,available:true},{id:'e',name:'Frites',family:'Accompagnements',price:700,available:false}];assert.deepEqual(publishedGroups(rows,'Accompagnements'),[]);assert.deepEqual(publishedSupplements(rows).map(x=>[x.id,x.price,x.available]),[['d',500,true],['e',700,false]]);assert.equal(basketStillAvailable(rows,{a:1,d:2}),true);assert.equal(basketStillAvailable(rows,{e:1}),false);assert.deepEqual(variantOrderLine(rows[3],2),{item:'d',qty:2})});

test('QR composition uses only compatible published SKUs, mandatory bounds and exact quotes',()=>{
 const main={id:'a',family:'Poisson',price:2500,available:true,garnish_revision:2,garnish_options:[{item:'d',min:1,max:2,published:true},{item:'e',min:0,max:1,published:true},{item:null,min:0,max:1,published:false}]};
 const rows=[main,{id:'d',family:'Accompagnements',price:500,available:true},{id:'e',family:'Accompagnements',price:700,available:false}];
 assert.deepEqual(qrGarnishLines(rows,main,{d:2}),[{item:'a',qty:1,quoted_price:2500,garnish_revision:2,garnish_sides:['d']},{item:'d',qty:2,quoted_price:500}]);
 for(const quantities of [{},{d:3},{d:1,e:1},{d:1,other:1},{d:1.5}])assert.equal(qrGarnishLines(rows,main,quantities),null);
 assert.equal(qrGarnishLines(rows,{...main,garnish_revision:0},{d:1}),null);
 assert.equal(qrGarnishLines(rows,{...main,garnish_options:[{item:null,min:1,max:2,published:false}]},{}),null);
});

test('shared QR sides and identical mains aggregate stock but preserve each allocation',()=>{
 const main={id:'a',family:'Poisson',price:2500,available:true,garnish_revision:2,garnish_options:[{item:'d',min:1,max:2,published:true}]};
 const rows=[main,{id:'d',family:'Accompagnements',price:500,available:true}];
 const first=qrGarnishLines(rows,main,{d:1}),second=qrGarnishLines(rows,main,{d:2});
 const combined=mergeQrGarnishComposition(first,second);
 assert.deepEqual(combined,[{item:'a',qty:2,quoted_price:2500,garnish_revision:2,garnish_groups:[{qty:1,sides:[{item:'d',qty:1}]},{qty:1,sides:[{item:'d',qty:2}]}]},{item:'d',qty:3,quoted_price:500}]);
 assert.equal(mergeQrGarnishComposition(first,[{...second[0],quoted_price:100},second[1]]),null);
 assert.equal(mergeQrGarnishComposition(first,[{...second[0],garnish_revision:3},second[1]]),null);
 let many=first;for(let n=1;n<10;n++)many=mergeQrGarnishComposition(many,first);assert.ok(many);assert.equal(mergeQrGarnishComposition(many,first),null);
});
