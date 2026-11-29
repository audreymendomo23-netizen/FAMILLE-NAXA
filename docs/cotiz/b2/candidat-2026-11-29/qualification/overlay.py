from pathlib import Path
import sys
root=Path(sys.argv[1])
def patch(path,old,new):
 p=root/path;s=p.read_text();assert s.count(old)==1,(path,old,s.count(old));p.write_text(s.replace(old,new))
gw='docs/cotiz/b1/gateway/index.ts'
patch(gw," if(action.startsWith('invite_link_')){", """ if(action.startsWith('b2_')){
 if(action==='b2_declare'){
 const ref=String(payload.reference||'').trim().toUpperCase();
 if(!/^[A-Z0-9 -]{4,80}$/.test(ref))return reply({error:'invalid_reference'},400);
 payload.reference_hash=await hash(ref);payload.reference_mask='••••'+ref.slice(-4);delete payload.reference;
 }
 return reply(await rpc('cz_b2_action',{p_actor:user.id,p_session:claims.session_id,p_action:action,p_payload:payload,p_request:request_id}));
 }
 if(action.startsWith('invite_link_')){""")
patch(gw,"path.startsWith('/rest/v1/rpc/cz_b1_')","(path.startsWith('/rest/v1/rpc/cz_b1_')||path==='/rest/v1/rpc/cz_b2_action')")
w='apps/web/cotiz/src/main.tsx'
patch(w,"import {KycEditor}","import {Finance} from './Finance';import {KycEditor}")
patch(w,"['groups',t('Mes tontines','My tontines')]","['finance',t('Cotisations et cycles','Contributions and cycles')],['groups',t('Mes tontines','My tontines')]")
patch(w,"{page==='home'&&","{page==='finance'&&verified&&<Finance groups={data.groups||[]} en={language==='en'} call={(a,b)=>api(a,b,token)}/>}\n{page==='home'&&")
a='apps/android/cotiz/src/main/java/cm/naxa/cotiz/MainActivity.kt'
patch(a,'"Liens invitation","Communautés"','"Liens invitation","Finance","Communautés"')
patch(a,' when(page){',' when(page){\n "Finance"->FinanceWorkspace(me?.optJSONArray("groups"),en,{act,b,cb->val s=token;run{val r=api.call(act,b,s);runOnUiThread{busy=false;if(token==s)cb(r)}}})')
# Reuse the real B1 Auth/Chromium harness and append isolated B2 scenarios.
p=root/'qualification/local-live.cjs';s=p.read_text();tail="\n }catch(e){console.error(String(e));process.exitCode=1}finally"
assert s.count(tail)==1 and 'result.length!==20' in s
extra=Path(__file__).with_name('finance-tests.cjs').read_text()
p.write_text(s.replace(tail,'\n'+extra+tail).replace('result.length!==20','result.length!==25'))
