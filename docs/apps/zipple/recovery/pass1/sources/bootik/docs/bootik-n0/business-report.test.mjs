import {test} from 'node:test';import assert from 'node:assert/strict';
import {businessReportRows,businessReportLines} from '../../apps/web/bootik/src/business-report.mjs';
import {pdfBytes} from '../../apps/web/bootik/src/pdf-export.mjs';
import {xlsxBytes} from '../../apps/web/bootik/src/xlsx-export.mjs';
test('reused report exporters preserve BOOTIK scope, unknown margin and literal spreadsheet text',()=>{
 const o={universe:'distributor',days:7,as_of:'2026-11-28T10:00:00Z',revenue_fcfa:'9007199254740993',sales_lines:2,cost_fcfa:null,gross_margin_fcfa:null,missing_cost_lines:1,open_purchase_orders:1,supplier_payable_fcfa:'750',low_stock_count:1,replenishment:[{sku:'=2+2',name:'Article <A>',unit:'unit',available:'1',open_purchase_quantity:'2',suggested_quantity:'3'}]};
 const rows=businessReportRows(o,'Site A','Distribution B');assert.ok(rows.some(r=>r.includes('Distributeurs')));assert.ok(rows.some(r=>r.includes('Site A')));assert.ok(rows.some(r=>r.includes('Indéterminé (coûts manquants)')));assert.ok(rows.some(r=>r.includes('9007199254740993 FCFA')));
 const pdf=new TextDecoder().decode(pdfBytes('BOOTIK',businessReportLines(rows)));assert.ok(pdf.startsWith('%PDF-1.4'));assert.ok(pdf.includes('Distribution B'));assert.ok(pdf.includes('%%EOF'));
 const xlsx=xlsxBytes(rows),raw=new TextDecoder().decode(xlsx);assert.equal(xlsx[0],80);assert.equal(xlsx[1],75);assert.ok(raw.includes('=2+2'));assert.ok(raw.includes('Article &lt;A&gt;'));assert.ok(!raw.includes('<f>'));
 assert.throws(()=>businessReportRows({...o,days:2},'A','B'));
});
