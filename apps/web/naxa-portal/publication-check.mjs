import {readFile} from 'node:fs/promises';
import {admittedCatalogue} from './release-gate.mjs';
import {products} from './catalogue.mjs';
const json=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'));
const status=await json('./publication-status.json'),media=await json('./media.json'),registry=await json('./release-registry.json');
const errors=[];
for(const [id,proof] of Object.entries(status.approvals)){if(!proof||typeof proof.reference!=='string'||!proof.reference.trim())errors.push(id);}
if(media.assets.some(a=>a.rights!=='existing-commercial-approved'))errors.push('media-rights');
const releases=admittedCatalogue(registry,products.map(p=>p.slug));
if(releases.size!==products.length)errors.push('product-release-coverage');
console.log(JSON.stringify({ready:errors.length===0,blockers:errors},null,2));
if(errors.length)process.exitCode=1;
