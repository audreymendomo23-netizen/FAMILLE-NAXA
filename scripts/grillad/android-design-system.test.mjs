import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../../apps/android/grillad/src/main/',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const blobSha=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
test('bundled typefaces match family assets byte for byte and include OFL',()=>{
 for(const [file,sha,license] of [['grillad_jakarta.ttf','0cb13a998ed525ba226d911b10d6c4c4f923a961','jakarta_OFL.txt'],['grillad_inter.ttf','047c92f6e2212473dc436020afed689527076d44','inter_OFL.txt'],['grillad_manrope.ttf','75274da58537d6123b14f2cd0c355ad4681fc2b3','manrope-OFL.txt']]){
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
test('Atelier foreground and container pairs meet WCAG AA contrast',()=>{
 function lum(hex){const [r,g,b]=hex.match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b}
 for(const [a,b] of [["701C2F","FFFFFF"],["F47B20","23160D"],["754B35","FFFFFF"],["F9E4E8","501323"],["F7EBDD","422719"],["F3E1D5","482A1B"],["FFFFFF","20191B"],["F3EEEE","353535"],["AD2328","FFFFFF"],["FFDAD9","570B12"],["FFB1BD","4F1020"],["701C2F","FFE1E6"],["FFB77A","23160D"],["603014","FFDCC3"],["E8BBA2","402515"],["5C3A28","F9DECF"],["191416","F8EFF0"],["45383C","E2D3D6"],["FFB4AB","410002"],["93000A","FFDAD6"],["EFB83D","353535"],["FFFFFF","175D36"]]){
  const v=[lum(a),lum(b)].sort((x,y)=>y-x);assert.ok((v[0]+.05)/(v[1]+.05)>=4.5,a+' / '+b);
 }
});
test('institutional palette is stable and Manrope is used in Compose',()=>{
 const palette=read('java/cm/naxa/grillad/GrilladPalette.kt').toString(),theme=read('java/cm/naxa/grillad/GrilladTheme.kt').toString();
 for(const color of ['FFFFFF','701C2F','F47B20','F7EBDD','754B35','25834E','EFB83D','D83B3F','353535'])assert.ok(palette.includes('0xFF'+color));
 assert.match(theme,/if\(dark\)GrilladEmberDark else GrilladEmberLight/);
 assert.doesNotMatch(theme,/dynamic(?:Dark|Light)ColorScheme/);
 assert.match(read('java/cm/naxa/grillad/GrilladTypography.kt').toString(),/R.font.grillad_manrope/);
 for(const file of ['MainActivity.kt','ConnectedGrillad.kt'])assert.doesNotMatch(read('java/cm/naxa/grillad/'+file).toString(),/GrilladPaletteChoices/);
});
test('white light surfaces, branded financial hero and existing login photograph',()=>{
 const palette=read('java/cm/naxa/grillad/GrilladPalette.kt').toString(),theme=read('java/cm/naxa/grillad/GrilladTheme.kt').toString();
 assert.match(palette,/background=Color.White,onBackground=GrilladAtelier.ink/);
 assert.match(palette,/surface=Color.White,onSurface=GrilladAtelier.ink/);
 assert.match(theme,/color=GrilladAtelier.burgundy,contentColor=Color.White/);
 assert.match(theme,/GrilladAuthPhoto\(photoDescription,tr\)/);
});
