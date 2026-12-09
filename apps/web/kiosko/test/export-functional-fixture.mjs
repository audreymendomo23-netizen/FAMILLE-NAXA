import {writeFileSync,mkdirSync} from 'node:fs';
import {connectedJournalRows,journalBytes} from '../src/connected-report.mjs';
const u=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0'),s={appCode:'kiosko',orgId:u(1),appId:u(2),siteId:u(3),userId:u(4)},base={org_id:s.orgId,app_id:s.appId,site_id:s.siteId};
const invoke=async op=>op==='workspace_context'?{app_code:'kiosko',app_id:s.appId,actor:s.userId,sites:[{org_id:s.orgId,site_id:s.siteId,name:'Site Alpha',read:true,write:false}]}:{...base,section:'journal',truncated:false,rows:[{kind:'deposit',network:'OM',amount:1000,result_version:3,status:'recorded_unverified'}]};
const rows=await connectedJournalRows(s,invoke,new Date('2026-12-09T23:30:00Z'));const out=process.argv[2];if(!out)throw Error('OUTPUT_REQUIRED');mkdirSync(out,{recursive:true});for(const ext of ['pdf','xlsx'])writeFileSync(out+'/journal.'+ext,journalBytes(rows,ext));
