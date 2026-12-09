"""Build-only overlay: never modify production source or use hosted credentials."""
from pathlib import Path
import sys, shutil
root=Path.cwd()
p=Path(sys.argv[1])
src=p/'apps/android/zipple/src/main/java/cm/naxa/zipple'
def edit(path,old,new):
    s=path.read_text()
    assert s.count(old)==1,(str(path),old,s.count(old))
    path.write_text(s.replace(old,new))
shutil.copy2(root/'docs/apps/zipple/manual-alpha/ZippleManualFixture.kt',src/'ZippleManualFixture.kt')
# Separate installation / storage; no Internet permission, no external sign-in.
module=p/'apps/android/zipple/build.gradle.kts'
edit(module,'applicationId="cm.naxa.zipple"','applicationId="cm.naxa.zipple.manualalpha"')
edit(module,'versionName="0.1.0"','versionName="0.2.0-manual-alpha"')
edit(module,'versionCode=1','versionCode=2')
manifest=p/'apps/android/zipple/src/main/AndroidManifest.xml'
# Remove INTERNET even if a transitive library declares it via manifest merge.
edit(manifest,'xmlns:android="http://schemas.android.com/apk/res/android"','xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools"')
edit(manifest,'<uses-permission android:name="android.permission.INTERNET"/>','<uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>')
edit(manifest,'android:label="Zipple"','android:label="ZIPPLE ALPHA Démo"')
auth=src/'ZippleAuth.kt'
edit(auth,'require(endpoint.startsWith("https://")){"API ZIPPLE non configurée"}','return@withContext ZippleManualFixture.request(endpoint,action,body,bearer)\n        @Suppress("UNREACHABLE_CODE")\n        require(endpoint.startsWith("https://")){"API ZIPPLE non configurée"}')
# Remove real network implementation completely from this separate variant.
s=auth.read_text();start=s.index('        @Suppress("UNREACHABLE_CODE")');end=s.rfind('\n    }\n}')
assert end>start
auth.write_text(s[:start]+s[end:])
connectivity=src/'ZippleConnectivity.kt'
s=connectivity.read_text();a=s.index('@Composable\ninternal fun rememberZippleConnectivity()')
connectivity.write_text(s[:a]+'// Local simulator availability only, not proof of network connectivity.\n@Composable internal fun rememberZippleConnectivity():Boolean=true\n')
worker=src/'ZippleSyncWorker.kt'
s=worker.read_text();a=s.index('  val work=OneTimeWorkRequestBuilder');b=s.index('\n }',a)
worker.write_text(s[:a]+'  // Manual ALPHA never schedules remote synchronization.\n  return\n'+s[b:])
main=src/'MainActivity.kt'
edit(main,'if(experienceCandidate)ZippleActivityChoice(activity,{activity=it},en,!busy)','''Text("ALPHA DÉMO — données fictives, aucune connexion réelle",color=MaterialTheme.colorScheme.error,style=MaterialTheme.typography.titleMedium)
 ZippleActivityChoice(activity,{activity=it;identifier="";password=""},en,!busy)
 var demoOpen by remember{mutableStateOf(false)}
 Box{
  OutlinedButton(onClick={demoOpen=true},enabled=activity.isNotBlank()&&!busy){Text("Choisir un profil de démonstration")}
  DropdownMenu(expanded=demoOpen,onDismissRequest={demoOpen=false}){
   ZippleManualFixture.profiles.filter{it.space==activity}.forEach{p->
    DropdownMenuItem(text={Text(p.label)},onClick={identifier="demo-"+p.id;password="123456";demoOpen=false})
   }
  }
 }''')
# No link launching production in this simulated APK.
s=main.read_text();a=s.index(' TextButton(enabled=!busy&&online,onClick={try{context.startActivity');b=s.index('\n TextButton(enabled=identifier.isNotBlank()',a)
main.write_text(s[:a]+s[b:])
edit(main,'Text(tr("Accès professionnel sécurisé","Secure professional access"))','Text("Utilisez uniquement les profils fictifs proposés. Aucun compte réel.")')
edit(main,'if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)\n   if(businessEndpoint','Text("ALPHA DÉMO — transactions fictives",color=MaterialTheme.colorScheme.error,style=MaterialTheme.typography.labelMedium)\n   if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)\n   if(businessEndpoint')
# Auth and business endpoints are fixed non-network sentinel addresses for fixture dispatch.
assert 'ZippleManualFixture.request' in auth.read_text()
assert 'url.openConnection()' not in auth.read_text()
assert 'android:name="android.permission.INTERNET" tools:node="remove"' in manifest.read_text()
assert 'cm.naxa.zipple.manualalpha' in module.read_text()

# Subscription simulation: derive all four amounts from the existing frozen policy.
import json
policy=json.loads((root/'docs/apps/zipple/POLITIQUE_COMMERCIALE_ZIPPLE.json').read_text())
assert policy['appId']=='ZIPPLE' and policy['currency']=='XAF'
lines=[]
for plan in ('ACCESS','PREMIUM'):
    for period in ('monthly','annual'):
        amount=policy['plans'][plan]['monthly']*policy['periods'][period]['paidMonths']
        assert amount==policy['plans'][plan][period] and isinstance(amount,int) and amount>0
        lines.append('        "'+plan+':'+period+'" -> '+str(amount)+'L')
(src/'ZippleDemoPrices.kt').write_text('package cm.naxa.zipple\ninternal object ZippleDemoPrices { fun amount(plan:String,period:String):Long=when(plan+":"+period){\n'+'\n'.join(lines)+'\n        else -> error("invalid demo offer")\n    } }\n')
for f in ('ZippleDemoBilling.kt','ZippleDemoSubscription.kt'):
    shutil.copy2(root/'docs/apps/zipple/manual-alpha'/f,src/f)
test=p/'apps/android/zipple/src/test/java/cm/naxa/zipple/ZippleDemoBillingTest.kt'
test.parent.mkdir(parents=True,exist_ok=True)
shutil.copy2(root/'docs/apps/zipple/manual-alpha/ZippleDemoBillingTest.kt',test)
workspace=src/'ZippleBusinessWorkspace.kt'
s=workspace.read_text();start=s.index('        "billing"->{');end=s.index('        "stock"->{',start)
workspace.write_text(s[:start]+'        "billing"->{ ZippleDemoSubscription(session,en) }\n'+s[end:])
# No CALL_PHONE permission even if a dependency requests it. No real USSD code in the overlay.
edit(manifest,'<uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>','<uses-permission android:name="android.permission.INTERNET" tools:node="remove"/><uses-permission android:name="android.permission.CALL_PHONE" tools:node="remove"/>')

# Client demo reuses approved dining assets (exact labels, no new remote fetch).
import hashlib
catalog=json.loads((root/'apps/web/zipple/public/zipple-dining/index.json').read_text())
choices={'Poulet braisé':'chicken','Poisson braisé':'fish','Salade composée':'mixed-salad','Jus de gingembre':'ginger','Omelette':'omelette','Brochettes de bœuf':'soya','Jus de mangue':'mango-juice'}
drawables=p/'apps/android/zipple/src/main/res/drawable-nodpi'
drawables.mkdir(parents=True,exist_ok=True)
clauses=[]
for label,id in choices.items():
    r=next(x for x in catalog['references'] if x['id']==id)
    assert label in r['aliases'] and r['license'] in ('CC0-1.0','CC-BY-3.0','CC-BY-4.0','CC-BY-SA-3.0','CC-BY-SA-4.0')
    source=root/'apps/web/zipple/public'/r['path'].lstrip('/')
    assert hashlib.sha256(source.read_bytes()).hexdigest()==r['sha256']
    res='zipple_demo_'+id.replace('-','_')
    shutil.copy2(source,drawables/(res+'.webp'))
    credit=r['author']+' · '+r['license']+' · '+r['file']+' · '+r['source']+' · '+r['license_url']+' · '+r['modifications']
    clauses.append('  '+json.dumps(label,ensure_ascii=False)+' -> R.drawable.'+res+' to '+json.dumps(credit,ensure_ascii=False))
(src/'ZippleDemoFoodPhoto.kt').write_text('''package cm.naxa.zipple
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
@Composable internal fun ZippleDemoFoodPhoto(name:String){
 val image=when(name){
'''+ '\n'.join(clauses)+'''
  else->null
 }?:return
 Image(painterResource(image.first),contentDescription=name,modifier=Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(12.dp)),contentScale=ContentScale.Crop)
 var credits by remember(name){mutableStateOf(false)}
 TextButton(onClick={credits=!credits}){Text("Crédit photo")}
 if(credits)Text(image.second,style=MaterialTheme.typography.bodySmall)
}
''')
shutil.copy2(root/'docs/apps/zipple/manual-alpha/ZippleDemoGuest.kt',src/'ZippleDemoGuest.kt')
instrument=p/'apps/android/zipple/src/androidTest/java/cm/naxa/zipple/ZippleDemoGuestInstrumentedTest.kt'
instrument.parent.mkdir(parents=True,exist_ok=True)
shutil.copy2(root/'docs/apps/zipple/manual-alpha/ZippleDemoGuestInstrumentedTest.kt',instrument)
edit(main,'var dark by remember { mutableStateOf(false) };var en by remember { mutableStateOf(false) }','var dark by remember { mutableStateOf(false) };var en by remember { mutableStateOf(false) };var guestSpace by remember{mutableStateOf("")}')
edit(main,' if(current!=null&&unlocked){',' if(guestSpace.isNotBlank()&&current==null){\n  ZippleDemoGuest(guestSpace,en){guestSpace=""}\n }else if(current!=null&&unlocked){')
edit(main,' ZippleActivityChoice(activity,{activity=it;identifier="";password=""},en,!busy)',''' Text("Accès client sans compte",style=MaterialTheme.typography.titleMedium)
 Button(enabled=!busy,onClick={guestSpace="restaurant"},modifier=Modifier.fillMaxWidth()){Text("Client Restaurant-Bar")}
 OutlinedButton(enabled=!busy,onClick={guestSpace="snack_bar"},modifier=Modifier.fillMaxWidth()){Text("Client Snack-Bar")}
 HorizontalDivider()
 Text("Accès professionnel",style=MaterialTheme.typography.titleMedium)
 ZippleActivityChoice(activity,{activity=it;identifier="";password=""},en,!busy)''')
# The existing cashier screen handles individual payments; grouped bills use exact local total.
edit(workspace,'if(collaborationCandidate&&canCash)key(session.member,site,session.token){ZippleCollaborativeCash(api,session,site,snapshot?.rows("tables").orEmpty(),cash,en,canCashWrite){load()}}','''if(collaborationCandidate&&canCash)key(session.member,site,session.token){ZippleCollaborativeCash(api,session,site,snapshot?.rows("tables").orEmpty(),cash,en,canCashWrite){load()}}
                if(canCash)ZippleDemoGroupCash(session,site,en){run{load()}}''')
edit(workspace,'it.optString("status")=="served"&&!it.optBoolean("settled",it.optBoolean("paid"))','it.optString("status")=="served"&&!it.optBoolean("settled",it.optBoolean("paid"))&&it.optString("demo_mode") !in setOf("M1","M3")')
