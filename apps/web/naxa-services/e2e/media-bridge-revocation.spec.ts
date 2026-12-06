import {test,expect} from "@playwright/test";
const base="https://naxa-services-e2e.invalid/rest/v1/rpc/";
const origin="https://naxa-services-media-e2e.invalid";
const grant="12345678-1234-1234-1234-123456789abc",device="87654321-4321-4321-4321-cba987654321";
const org="20000000-0000-4000-8000-000000000001",site="30000000-0000-4000-8000-000000000001";
const url=origin+"/security/media/fixture_audio_12345678";
// Twenty seconds of synthetic silent PCM; no camera, microphone or real client data.
function silence(){
 const n=8000*20*2,b=Buffer.alloc(44+n);
 b.write("RIFF",0);b.writeUInt32LE(36+n,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n,40);return b;
}
for(const reason of ["withdrawal","forbidden"] as const){
 test("B2-04 existing Web player stops synthetic media on "+reason,async({page,context})=>{
  let withdrawn=false,lists=0,opens=0;
  const expires=new Date(Date.now()+120000).toISOString(),wav=silence();
  const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json"};
  // Fail any external request except these fixture endpoints; no live system access.
  await context.route("https://**/*",route=>route.abort());
  await context.route(base+"**",async route=>{
   if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
   const payload=route.request().postDataJSON();
   expect(payload.p_org).toBe(org);expect(payload.p_site).toBe(site);
   expect(route.request().headers().authorization).toBe("Bearer fixture-only-jwt-never-production");
   if(route.request().url()===base+"ns_v1_security_media_list"){
    lists++;
    const status=withdrawn&&reason==="forbidden"?403:200;
    return route.fulfill({status,headers,body:JSON.stringify({state:"linked",grants:withdrawn?[]:[{id:grant,device_id:device,label:"Fixture audio",expires_at:expires}]})});
   }
   if(route.request().url()===base+"ns_v1_security_media_open"){
    opens++;expect(payload.p_grant).toBe(grant);
    return route.fulfill({status:200,headers,body:JSON.stringify({state:"authorized",id:grant,device_id:device,playback_url:url,expires_at:expires})});
   }
   return route.fulfill({status:404,headers,body:"{}"});
  });
  await context.route(url,async route=>{
   const range=route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
   if(range){
    const start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):wav.length-1,wav.length-1);
    if(start>=wav.length||end<start)return route.fulfill({status:416,headers:{"Content-Range":"bytes */"+wav.length}});
    return route.fulfill({status:206,contentType:"audio/wav",headers:{"Accept-Ranges":"bytes","Content-Range":"bytes "+start+"-"+end+"/"+wav.length},body:wav.subarray(start,end+1)});
   }
   return route.fulfill({status:200,contentType:"audio/wav",headers:{"Accept-Ranges":"bytes"},body:wav});
  });
  await page.goto("/e2e/media-bridge-harness.html");
  await page.getByRole("button",{name:"Charger mes autorisations"}).click();
  await page.getByRole("button",{name:"Ouvrir la lecture"}).click();
  const video=page.locator("video");await expect(video).toHaveAttribute("src",url);
  const old=await video.elementHandle();if(!old)throw Error("MISSING_PLAYER");
  await old.evaluate(async el=>{const v=el as HTMLVideoElement;v.muted=true;await v.play();});
  await expect.poll(()=>old.evaluate(el=>(el as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  withdrawn=true;
  await expect(video).toHaveCount(0,{timeout:12000});
  await expect(page.getByRole("alert")).toContainText("Lecture ou autorisation indisponible.");
  expect(await old.evaluate(el=>({paused:(el as HTMLVideoElement).paused,src:el.getAttribute("src")}))).toEqual({paused:true,src:null});
  expect(lists).toBeGreaterThanOrEqual(2);expect(opens).toBe(1);
 });
}
