// Disposable BOOTIK/PostgREST + Android acceptance fixture for the My NAXA credential hand-off.
// Tests the public native provision SQL and Android UI. The private v9 controller and real
// Supabase Auth service are not stored here and not invoked by this fixture.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

export function registerMyNaxaAndroidRehearsal({test,psql,call,verifier,android}){
 if(!android)return;
 test('My NAXA credential shape: actual BOOTIK provision SQL and Android first login',async()=>{
  const organization_id=randomUUID(),site_id=randomUUID(),activity_id=randomUUID(),central_user_id=randomUUID(),event=randomUUID(),actor=randomUUID();
  const initial='bk-'+event.replaceAll('-',''),personal='BK-RECETTE-'+randomBytes(6).toString('hex').toUpperCase();
  const temporary=randomBytes(18).toString('base64url'),password=randomBytes(18).toString('base64url');
  const salt=randomBytes(16).toString('hex'),verifierHash=await verifier(temporary,salt);
  const installation=randomUUID();
  const input={kind:'organization',organization_id,site_id,activity_id,central_user_id,universe:'retailer',profile:'boutique',
   organization_name:'Organisation BOOTIK Fictive',site_name:'Site Test',activity_name:'Boutique Test',display_name:'Gestionnaire Test',identifier:initial};
  const stmt="select bootik.bk_family_provision('"+event+"','"+actor+"','"+JSON.stringify(input)+"'::jsonb,'"+salt+"','"+verifierHash+"');";
  const runProvision=()=>{
   // All values are runner-generated UUID/hex or fixed strings. This is disposable localhost only.
   const result=psql('begin; set local role bootik_provision_runtime; '+stmt+' commit;');
   return JSON.parse(result);
  };
  psql("insert into auth.users(id) values('"+central_user_id+"');");
  const created=runProvision();
  assert.equal(created.state,'provisioned');assert.equal(created.fresh,true);
  assert.equal(created.identifier,initial);
  assert.equal(created.member_id,central_user_id);assert.equal(created.organization_id,organization_id);assert.equal(created.site_id,site_id);
  const replay=runProvision();
  assert.equal(replay.fresh,false);assert.equal(replay.member_id,central_user_id);
  const cert=readFileSync(process.env.BOOTIK_B2B_CERT).toString('base64');
  const fixture=Buffer.from(JSON.stringify({initial,temporary,personal,password,installation})).toString('base64url');
  let result;
  try{
   result=(await promisify(execFile)('adb',['shell','am','instrument','-w','-r','-e','class','cm.naxa.bootik.BootikMyNaxaConnectedLoginTest#provisionalOwnerConfiguresAccessThenSignsIn','-e','bootikMyNaxaConnected','1','-e','bootikMyNaxaAccount',fixture,'-e','bootikB2bCert',cert,'cm.naxa.bootik.test/androidx.test.runner.AndroidJUnitRunner'],{encoding:'utf8',timeout:90000})).stdout;
  }catch{throw Error('BOOTIK first login instrumentation failed to execute');}
  assert.ok(/^OK \(1 test\)\r?$/m.test(result) && /BOOTIK_MY_NAXA_ANDROID_SETUP_PASS/.test(result) &&
   !/FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=|INSTRUMENTATION_ABORTED|Process crashed/.test(result),'Android first login did not pass');
  const check=psql("select count(*)::text||':'||bool_and(pc.requires_change=false)::text from bootik.bk_members m join bootik.bk_credentials c using(organization_id,app_id,user_id) join bootik.bk_password_controls pc using(organization_id,app_id,user_id) where m.organization_id='"+organization_id+"' and m.user_id='"+central_user_id+"' and m.active and m.role='promoteur' and c.identifier='"+personal.toLowerCase()+"';");
  assert.equal(check,'1:true');
  const sessions=psql("select count(*)::text||':'||count(*) filter(where revoked_at is null)::text from bootik.bk_sessions where organization_id='"+organization_id+"' and user_id='"+central_user_id+"' and installation_id='"+installation+"' and platform='android';");
  assert.equal(sessions,'2:1');
  const retired=await call('login',{identifier:initial,password:temporary,installation_id:installation,platform:'android'});
  assert.equal(retired.status,401);
  console.log('BOOTIK_MY_NAXA_CREDENTIAL_HANDOFF_ANDROID_AND_SQL_PASS');
 });
}
