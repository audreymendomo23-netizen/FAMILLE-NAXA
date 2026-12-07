import test from 'node:test';
import assert from 'node:assert/strict';
import {pagesStaffProfile} from './release-profile.mjs';
const baseline={CF_PAGES:'1',CF_PAGES_BRANCH:'work/naxa-control-20261203',CF_PAGES_URL:'https://123abc.naxa-control.pages.dev',VITE_CONTROL_RELEASE_MODE:'admin-initial',VITE_CONTROL_CLIENT_PROVISION:'true',VITE_ADMIN_SUPABASE_URL:'https://idupfjbkwjcavyisxteo.supabase.co',VITE_ADMIN_PUBLIC_KEY:'sb_publishable_fixture'};
test('Pages release is constrained to the existing Control project and branch',()=>{
 const p=pagesStaffProfile(baseline);assert.equal(p.VITE_CONTROL_PASSWORD_ONLY,'true');assert.equal(p.VITE_CONTROL_DUAL_WORKSPACE,'true');assert.equal(p.VITE_CONTROL_STAFF_GOVERNANCE,'true');assert.equal(p.VITE_CONTROL_STAFF_DEFAULT,'true');assert.equal(p.VITE_CONTROL_FINANCIAL_READS,'true');assert.equal(p.VITE_CONTROL_LOYABLE_PASSWORD_ONLY,'true');assert.equal(p.VITE_CONTROL_INTEGRATION_READS,'true');assert.equal(p.VITE_CONTROL_NATIVE_CLIENTS,'true');
 for(const delta of [{CF_PAGES:'0'},{CF_PAGES_BRANCH:'main'},{CF_PAGES_URL:'https://x.naxa-zipple.pages.dev'},{CF_PAGES_URL:'https://naxa-control.pages.dev.invalid'},{CF_PAGES_URL:'http://naxa-control.pages.dev'},{VITE_CONTROL_DUAL_WORKSPACE:'false'}])assert.equal(pagesStaffProfile({...baseline,...delta}),null);
 for(const delta of [{VITE_CONTROL_RELEASE_MODE:'staff-initial'},{VITE_CONTROL_CLIENT_PROVISION:'false'},{VITE_CONTROL_LOYABLE_PASSWORD_ONLY:'false'},{VITE_ADMIN_PUBLIC_KEY:'sb_secret_fixture'},{VITE_ADMIN_PUBLIC_KEY:'unknown'},{VITE_ADMIN_SUPABASE_URL:'https://another.supabase.co'}])assert.throws(()=>pagesStaffProfile({...baseline,...delta}));
 assert.ok(pagesStaffProfile({...baseline,VITE_ADMIN_PUBLIC_KEY:'e30.'+Buffer.from(JSON.stringify({role:'anon'})).toString('base64url')+'.fixture'}));
});

test('scoped STAFF preview is exact-origin opt-in and never enables the production alias',()=>{
 const preview=baseline.CF_PAGES_URL, opt={...baseline,CF_PAGES_BRANCH:'work/naxa-control-staff-preview',CONTROL_SCOPED_STAFF_PREVIEW:'true',CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:preview};
 assert.equal(pagesStaffProfile({...opt,CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:undefined}).VITE_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN,preview);
 assert.equal(pagesStaffProfile({...opt,CF_PAGES_BRANCH:baseline.CF_PAGES_BRANCH}).VITE_CONTROL_SCOPED_STAFF_CANDIDATE,'false');
 assert.equal(pagesStaffProfile(baseline).VITE_CONTROL_SCOPED_STAFF_CANDIDATE,'false');
 assert.equal(pagesStaffProfile({...baseline,VITE_CONTROL_SCOPED_STAFF_CANDIDATE:'true'}).VITE_CONTROL_SCOPED_STAFF_CANDIDATE,'false');
 assert.equal(pagesStaffProfile(opt).VITE_CONTROL_SCOPED_STAFF_CANDIDATE,'true');
 assert.equal(pagesStaffProfile(opt).VITE_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN,preview);
 for(const delta of [{CONTROL_SCOPED_STAFF_PREVIEW:'false'},{CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:'https://654321.naxa-control.pages.dev'},{CF_PAGES_URL:'https://naxa-control.pages.dev',CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:'https://naxa-control.pages.dev'},{CF_PAGES_URL:'https://work-naxa-control.naxa-control.pages.dev',CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN:'https://work-naxa-control.naxa-control.pages.dev'}]){
  const p=pagesStaffProfile({...opt,...delta});assert.equal(p.VITE_CONTROL_SCOPED_STAFF_CANDIDATE,'false');assert.equal(p.VITE_CONTROL_SCOPED_STAFF_PREVIEW_ORIGIN,'');
 }
});
