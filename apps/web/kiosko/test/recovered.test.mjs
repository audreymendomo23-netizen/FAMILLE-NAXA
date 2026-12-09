import test from 'node:test';import assert from 'node:assert/strict';
import {createDemo} from '../src/manual-domain.mjs';import {demoPdf,demoXlsx,demoReportRows} from '../src/report-export.mjs';
import {organizationModes,authorizedSiteSelection,modePreferenceKey} from '../src/recovered/organization-mode.mjs';import {previewKioskoStock} from '../src/recovered/stock-import.mjs';import {businessAdvice} from '../src/recovered/business-advisor.mjs';
test('report exports retain current site only',()=>{let s=createDemo();assert.equal(demoReportRows(s,'A')[0][1],'A');assert.throws(()=>demoPdf(s,'C'));assert.equal(new TextDecoder().decode(demoPdf(s,'A').slice(0,8)),'%PDF-1.4');assert.deepEqual([...demoXlsx(s,'A').slice(0,4)],[80,75,3,4])});
test('owner UI preferences do not grant rights',()=>{assert.equal(organizationModes('owner').length,3);assert.deepEqual(organizationModes('agent'),[]);assert.equal(authorizedSiteSelection([{id:'A'}],'B'),null);assert.match(modePreferenceKey('org','user'),/^kiosko:/)});
test('CSV preview preserves zeros and rejects duplicate',()=>{const csv='nom;sku;unite;prix_fcfa;quantite_initiale;code_barres\nCable;CB1;piece;2000;5;00123\nCable;CB1;piece;2000;5;00123';let p=previewKioskoStock('kiosko','accessories',csv);assert.equal(p[0].item.barcode,'00123');assert.equal(p[1].status,'rejected');assert.throws(()=>previewKioskoStock('campus237','accessories',csv))});
test('advisor flags missing cost',()=>assert.match(businessAdvice({gross_margin_fcfa:null})[0],/coûts/));

import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
test('G recovered modules match audited Git blobs; dependency review required on changes',()=>{
 const expected={'pdf-export.mjs':'c15fdd8db6f77a187e69e8a642c59b0c0b8a8f49','xlsx-export.mjs':'7d307e962808f40db72cdc68439c65cee492a304','organization-mode.mjs':'96d7a14de9231ebde95ae7c8910a96a25349ed33','business-advisor.mjs':'29bb43449c0d426cb734fbf49e605f7696e978cc','stock-import.mjs':'c7ec5d5ccc5bad51f51e09029083055f51ec5131'};
 for(const [name,sha] of Object.entries(expected)){
  const body=readFileSync(new URL('../src/recovered/'+name,import.meta.url));
  const gitHash=createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex');
  assert.equal(gitHash,sha,name+' changed: re-audit provenance and dependencies');
 }
});
