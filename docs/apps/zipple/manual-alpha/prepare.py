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
edit(module,'versionName="0.1.0"','versionName="0.1.0-manual-alpha"')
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
