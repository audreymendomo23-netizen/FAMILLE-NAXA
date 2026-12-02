import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,realpathSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const script=fileURLToPath(new URL("./ci-npm-install.sh",import.meta.url));
function fixture(t,kind){
 const root=mkdtempSync(join(tmpdir(),"zp-npm-test-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bin=join(root,"bin"),temp=join(root,"temp"),work=join(root,"work");for(const p of [bin,temp,work])mkdirSync(p);
 writeFileSync(join(bin,"npm"),"#!/usr/bin/env node\nconst fs=require(\"fs\"),p=require(\"path\");\nconst args=process.argv.slice(2),counter=p.join(process.env.RUNNER_TEMP,\"calls\");\nlet calls=fs.existsSync(counter)?JSON.parse(fs.readFileSync(counter,\"utf8\")):[];\ncalls.push(args);fs.writeFileSync(counter,JSON.stringify(calls));\nif(process.env.FAKE_KIND===\"fatal\"){console.error(\"npm error code ERESOLVE\");process.exit(1)}\nif(process.env.FAKE_KIND===\"network\"&&calls.length===1){console.error(\"npm error code ECONNRESET\");process.exit(1)}\nif(process.env.FAKE_KIND===\"mixed\"){console.error(\"npm error code ECONNRESET\");console.error(\"npm error code EINTEGRITY\");process.exit(1)}\nif(args.includes(\"--prefix\")){const prefix=args[args.indexOf(\"--prefix\")+1],m=JSON.parse(fs.readFileSync(p.join(prefix,\"package.json\")));\nfor(const [name,version] of Object.entries(m.dependencies)){const dir=p.join(prefix,\"node_modules\",name);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(p.join(dir,\"package.json\"),JSON.stringify({name,version}));}}\n",{mode:0o755});
 writeFileSync(join(bin,"sleep"),"#!/bin/sh\nexit 0\n",{mode:0o755});
 const env={...process.env,GITHUB_ACTIONS:"true",GITHUB_WORKSPACE:work,RUNNER_TEMP:temp,FAKE_KIND:kind,PATH:bin+":"+process.env.PATH};
 return {root,work,temp,run:(...args)=>spawnSync("bash",[script,...args],{cwd:work,env,encoding:"utf8"}),calls:()=>JSON.parse(readFileSync(join(temp,"calls"),"utf8"))};
}
test("pg tools never enter monorepo resolution and use exact package",t=>{const f=fixture(t,"ok"),r=f.run("tools","pg@8.13.3");assert.equal(r.status,0,r.stderr);const [call]=f.calls();assert.deepEqual(call.slice(0,4),["--prefix",join(f.temp,"zipple-ci-tools"),"--workspaces=false","install"]);assert.equal(realpathSync(join(f.work,"node_modules","pg")),join(f.temp,"zipple-ci-tools","node_modules","pg"));assert.equal(f.calls().length,1);assert.ok(call.includes("--ignore-scripts"));assert.ok(call.includes("--fetch-timeout=30000"))});
test("only explicit network failure is retried",t=>{const f=fixture(t,"network"),r=f.run("workspace","@famille/zipple-web");assert.equal(r.status,0,r.stderr);assert.equal(f.calls().length,2);assert.match(r.stdout,/ZIPPLE_NPM_TRANSPORT_RETRY/)});
for(const kind of ["fatal","mixed"])test("dependency or integrity error fails immediately: "+kind,t=>{const f=fixture(t,kind),r=f.run("workspace","@famille/zipple-web");assert.notEqual(r.status,0);assert.equal(f.calls().length,1)});
test("unapproved tools are rejected before npm",t=>{const f=fixture(t,"ok"),r=f.run("tools","typescript@5.6.3");assert.notEqual(r.status,0);assert.match(r.stderr,/ZIPPLE_CI_TOOL_NOT_ALLOWED/)});
