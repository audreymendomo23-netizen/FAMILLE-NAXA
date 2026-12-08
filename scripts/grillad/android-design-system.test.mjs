import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../apps/android/grillad/src/main/',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const blobSha=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
test('bundled typefaces match family assets byte for byte and include OFL',()=>{
 for(const [file,sha,license] of [['grillad_jakarta.ttf','0cb13a998ed525ba226d911b10d6c4c4f923a961','jakarta_OFL.txt'],['grillad_inter.ttf','047c92f6e2212473dc436020afed689527076d44','inter_OFL.txt']]){
  assert.equal(blobSha(read('res/font/'+file)),sha);
  assert.match(read('assets/licenses/'+license).toString(),/SIL OPEN FONT LICENSE/i);
 }
});
test('official rounded vector resources and license are bundled locally',()=>{
 const names=readdirSync(new URL('res/drawable/',root)).filter(n=>/^grillad_symbol_.*\.xml$/.test(n));
 assert.equal(names.length,21);
 for(const name of names){const xml=read('res/drawable/'+name).toString();assert.match(xml,/android:viewportWidth="960"/);assert.match(xml,/android:translateY="960"/);assert.match(xml,/android:pathData="/)}
 assert.match(read('assets/licenses/material_symbols_APACHE.txt').toString(),/Apache License/);
 assert.match(read('assets/licenses/material_symbols_SOURCE.txt').toString(),/10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7/);
 const theme=read('java/cm/naxa/grillad/GrilladTheme.kt').toString();
 for(const name of names)assert.ok(theme.includes('R.drawable.'+name.slice(0,-4)),name);
});
test('confirmed fallback text and container pairs meet WCAG AA contrast',()=>{
 function lum(hex){const [r,g,b]=hex.match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b}
 for(const [a,b] of [["FF6A00","291200"],["FF9A36","291200"],["FFC400","2D2100"],["C92C19","FFFFFF"],["FF7566","360900"],["FFE0C2","451B00"],["FFF0AA","302300"],["783000","FFE0C2"],["5C4500","FFF0AA"],["FFFFFF","251A12"],["F5F5F5","4C4540"],["FFFFFF","C2410C"],["2C1B12","FFF3E8"],["FF6A00","291200"],["FFCC36","291200"]]){
  const v=[lum(a),lum(b)].sort((x,y)=>y-x);assert.ok((v[0]+.05)/(v[1]+.05)>=4.5,a+' / '+b);
 }
});

test('vivid palette stays selectable and system colors stay default',()=>{
 const palette=read('java/cm/naxa/grillad/GrilladPalette.kt').toString();const theme=read('java/cm/naxa/grillad/GrilladTheme.kt').toString();
 assert.match(palette,/getBoolean\(PALETTE_KEY,true\)/);assert.match(theme,/if\(dynamic&&android.os.Build.VERSION.SDK_INT>=31\)/);assert.match(theme,/if\(dark\)baseScheme else grilladWhiteSurfaces\(baseScheme\)/);
 for(const color of ['FF6A00','FFC400','C92C19','FF9A36','FF7566'])assert.ok(palette.includes('0xFF'+color));
});

test('white is dominant in light mode and hero and login use theme surfaces',()=>{
 const palette=read('java/cm/naxa/grillad/GrilladPalette.kt').toString();const theme=read('java/cm/naxa/grillad/GrilladTheme.kt').toString();
 assert.match(palette,/background=Color.White,surface=Color.White,surfaceBright=Color.White/);
 assert.match(theme,/containerColor=c.surface,contentColor=c.onSurface/);
 assert.match(theme,/height\(5.dp\).background\(Brush.horizontalGradient/);
 assert.doesNotMatch(theme,/containerColor=Color\(0xFFFF6A00\)/);
});
