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

test("B4 reporting evidence is associated and captured without promoting partial recipes",()=>{
 const dir=mkdtempSync(join(tmpdir(),"wm-capture-b4-"));
 try{
  copyFileSync(new URL("./product-bulk-capture.mjs",import.meta.url),join(dir,"product-bulk-capture.mjs"));
  const entries=[];
  for(let i=1;i<=7;i++){const name="qualification-wave-0"+i+".json";const src=new URL("./"+name,import.meta.url);copyFileSync(src,join(dir,name));entries.push(...JSON.parse(readFileSync(src,"utf8")).entries);}
  const expected={
   "B4.1-R01":["B4 actual calendar statistics and scope"],
   "B4.1-R03":["B4 actual calendar statistics and scope"],
   "B4.1-R05":["WAVE06 real authorized summary refresh retains selected period"],
   "B4.2-R02":["actual editable nominative survey preserves secrecy until closure"],
   "B4.2-R03":["real duration extension and delayed anonymous multiple choice survey","B4 targeted ten point survey and transparent denominator"],
   "B4.3-R06":["B4 targeted ten point survey and transparent denominator","B4 actual Edge majority rules, abstention secrecy and denominator"]
  };
  for(const [id,markers] of Object.entries(expected)){const e=entries.find(x=>x.id===id);assert.ok(e,id);assert.equal(e.complete,false,id);for(const marker of markers)assert.ok(e.markers.some(m=>m.suite==="replay"&&m.marker===marker),id+": "+marker);}
  const markers=[...new Set(Object.values(expected).flat())],sha="b".repeat(40),out=join(dir,"receipts.jsonl");
  writeFileSync(join(dir,"replay.mjs"),"for(const m of "+JSON.stringify(markers)+")console.log('PASS '+m);");
  const run=spawnSync(process.execPath,[join(dir,"product-bulk-capture.mjs"),"replay","replay.mjs"],{env:{...process.env,GITHUB_SHA:sha,WM_BULK_RECEIPTS:out},encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  assert.deepEqual(readFileSync(out,"utf8").trim().split("\n").map(JSON.parse),markers.map(marker=>({suite:"replay",sha,marker})));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
