import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,copyFileSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
const markers=[
 "real isolated offline ASR preflight en with identical worker environment",
 "real isolated offline ASR preflight fr with identical worker environment",
 "offline ASR silent input emits no transcript",
 "real offline French speech to English translation to synthesized audio to intelligible English ASR"
];
test("existing ASR preflight markers are captured with exact SHA and child failure is preserved",()=>{
 const dir=mkdtempSync(join(tmpdir(),"wm-capture-test-"));
 try{
  const source=new URL("./product-bulk-capture.mjs",import.meta.url);
  copyFileSync(source,join(dir,"product-bulk-capture.mjs"));
  for(let i=1;i<=7;i++)copyFileSync(new URL("./qualification-wave-0"+i+".json",import.meta.url),join(dir,"qualification-wave-0"+i+".json"));
  const fixture=join(dir,"asr-preflight.mjs"),out=join(dir,"receipts.jsonl"),sha="a".repeat(40);
  const invoke=(suite="audio",entry="asr-preflight.mjs")=>spawnSync(process.execPath,[join(dir,"product-bulk-capture.mjs"),suite,entry],{env:{...process.env,GITHUB_SHA:sha,WM_BULK_RECEIPTS:out},encoding:"utf8"});
  writeFileSync(fixture,"for(const m of "+JSON.stringify(markers)+")console.log('PASS '+m);console.log('PASS unregistered marker');");
  const ok=invoke();assert.equal(ok.status,0,ok.stderr);
  const rows=readFileSync(out,"utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(rows,markers.map(marker=>({suite:"audio",sha,marker})));
  writeFileSync(fixture,"process.exitCode=7;");
  assert.equal(invoke().status,7);
  assert.notEqual(invoke("replay","asr-preflight.mjs").status,0);
  assert.deepEqual(readFileSync(out,"utf8").trim().split("\n").map(JSON.parse),rows);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
