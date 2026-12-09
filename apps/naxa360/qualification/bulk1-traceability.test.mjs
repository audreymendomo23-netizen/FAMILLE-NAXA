// Guard structural traceability only; passing is not a product acceptance decision.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url),'utf8');
const cdc=read('docs/cahiers-des-charges/NAXA_360_V1_0.md');
const cfg=read('docs/naxa360/B0_2_DONNEES_CONFIG_CALCULS.md');
const matrix=read('docs/naxa360/MATRICE_CLOTURE_BULK1.md');
const expected=[...cdc.matchAll(/^([A-Z][A-Z0-9]+-\d{2}) /gm),...cfg.matchAll(/^(CONFIG-\d{2}) :/gm)].map(m=>m[1]).sort();
const rows=matrix.split('\n').filter(l=>/^\| [A-Z][A-Z0-9]+-\d{2} \|/.test(l)).map(l=>l.split('|').slice(1,-1).map(x=>x.trim()));
assert.equal(new Set(expected).size,expected.length);
assert.deepEqual(rows.map(r=>r[0]).sort(),expected);
for(const r of rows){assert.equal(r.length,6);assert.ok(['P','O'].includes(r[1]),'A V status requires an independently reviewed atomic acceptance register');assert.match(r[2],/^[1-4](,[1-4])*$/);assert.ok(r.slice(3).every(Boolean));}
const catalog=cdc.split('\n').find(l=>l.startsWith('Modules : ')).slice(10).replace(/\.$/,'').split(' ; ').map(x=>x.trim());
const moduleRows=matrix.split('\n').filter(l=>/^\| \d{2} \|/.test(l)).map(l=>l.split('|').slice(1,3).map(x=>x.trim()).join(' '));
assert.deepEqual(moduleRows,catalog);
const section=(a,b)=>matrix.split(a)[1].split(b)[0].split('\n').filter(l=>l.startsWith('| ')&&!l.startsWith('|---')&&!l.startsWith('| Studio |')&&!l.startsWith('| Assistant |')).map(l=>l.split('|')[1].trim());
const studios=cdc.split('\n').find(l=>l.startsWith('Studios : ')).slice(10).split('. ')[0].split(', ').map(x=>x.trim());
assert.deepEqual(section('## Catalogue des studios','## Assistants'),studios);
const names=cdc.split('\n').find(l=>l.startsWith('IA-01 ')).split(': ')[1].split('. ')[0].split(', ');
assert.deepEqual(section('## Assistants','## Obligations non numérotées'),names);
console.log('NAXA360_TRACEABILITY_STRUCTURE_PASS '+expected.length+' IDs, '+moduleRows.length+' modules, '+studios.length+' studios, '+names.length+' assistants; no product acceptance implied');
