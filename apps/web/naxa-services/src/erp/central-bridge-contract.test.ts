import {describe,it,expect} from "vitest";
import {bridgeId,supportReceipt,securitySnapshot,personalSupportRequests,mediaGrants,mediaPlayback,livecareThread} from "./central-bridge-contract";
const id="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
describe("central support and SECURITY candidate bridge",()=>{
 it("accepts only the matching durable ticket",()=>{expect(supportReceipt({state:"confirmed",ticket_id:id,status:"open"},id)).toEqual({id,status:"open"});expect(()=>supportReceipt({state:"confirmed",ticket_id:other,status:"open"},id)).toThrow();});
 it("does not fabricate an acknowledgement",()=>{expect(supportReceipt({state:"unavailable"},id)).toBeNull();expect(()=>supportReceipt({ok:true},id)).toThrow();});
 it("returns only explicitly permitted snapshot fields",()=>{expect(securitySnapshot({state:"linked",devices:[{id,label:"Camera",kind:"camera",secret:"never"}],incidents:[]})).toEqual({devices:[{id,label:"Camera",kind:"camera"}],incidents:[]});});
 it("rejects malformed and oversized data",()=>{expect(()=>bridgeId("not-id")).toThrow();expect(()=>securitySnapshot({state:"linked",devices:Array(101).fill({id,label:"x",kind:"camera"}),incidents:[]})).toThrow();expect(securitySnapshot({state:"unavailable"})).toBeNull();});
});

describe("personal support and SECURITY media",()=>{
 it("accepts only server listed tickets and excludes extra data",()=>{expect(personalSupportRequests({state:"linked",requests:[{id,subject:"Mine",status:null,description:"private"}]})).toEqual([{id,title:"Mine",status:null}]);});
 it("does not expose playback paths in the grant list",()=>{expect(mediaGrants({state:"linked",grants:[{id,device_id:other,label:"Camera",expires_at:"2026-12-06T20:00:00Z",playback_url:"https://bad.invalid"}]})).toEqual([{id,device:other,label:"Camera",expires:"2026-12-06T20:00:00Z"}]);});
 it("requires own grant, exact trusted HTTPS origin, path and unexpired lease",()=>{const now=Date.parse("2026-12-06T20:00:00Z"),origin="https://media.example.invalid";const grant={state:"authorized",id,device_id:other,expires_at:"2026-12-06T20:02:00Z",playback_url:origin+"/security/media/fixture_video_12345678"};expect(mediaPlayback(grant,id,other,origin,now).expires).toBe(now+120000);for(const bad of [{...grant,id:other},{...grant,playback_url:"https://other.invalid/security/media/fixture_video_12345678"},{...grant,playback_url:grant.playback_url+"?x=y"},{...grant,expires_at:"2026-12-06T19:59:00Z"}])expect(()=>mediaPlayback(bad,id,other,origin,now)).toThrow();});
});

describe("reused Livecare thread",()=>{
 it("rejects cross-ticket and wrong reply receipts",()=>{const v={state:"linked",ticket_id:id,case_state:"assigned",event_id:other,messages:[{id,body:"QA",mine:false,created_at:"2026-12-06T20:00:00Z"}]};expect(livecareThread(v,id,other).messages[0].mine).toBe(false);expect(()=>livecareThread(v,other)).toThrow();expect(()=>livecareThread(v,id,id)).toThrow();});
 it("does not presume a case exists",()=>expect(livecareThread({state:"not_started",ticket_id:id},id).state).toBe("not_started"));
});
