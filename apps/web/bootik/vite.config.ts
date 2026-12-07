import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve,relative,sep} from "node:path";
import {createHash} from "node:crypto";
// Package the entire public static shell on first install, including hashed JS/CSS.
export default defineConfig({plugins:[react(),{
 name:"bootik-offline-release",apply:"build",
 writeBundle(options){
  const dir=resolve(options.dir||"dist");
  const walk=(base:string):string[]=>readdirSync(base,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(resolve(base,entry.name)):[resolve(base,entry.name)]);
  const files=walk(dir).map(path=>"/"+relative(dir,path).split(sep).join("/")).filter(path=>path==="/index.html"||path.startsWith("/assets/")||/^\/[A-Za-z0-9_.-]+\.(?:png|jpg|jpeg|webp|svg|ico|webmanifest|woff2?)$/.test(path)).sort();
  const worker=resolve(dir,"sw.js"),template=readFileSync(worker,"utf8");
  const marker="/* BOOTIK_RELEASE */null";
  if(!files.includes("/index.html")||!files.some(path=>path.startsWith("/assets/")&&path.endsWith(".js"))||!template.includes(marker))throw Error("BOOTIK_OFFLINE_BUILD_INCOMPLETE");
  const hash=createHash("sha256").update(template);
  for(const path of files)hash.update(path).update(readFileSync(resolve(dir,"."+path)));
  const release={id:hash.digest("hex").slice(0,24),files};
  writeFileSync(worker,template.replace(marker,JSON.stringify(release)));
 }
}]});
