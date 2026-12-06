import {describe,it,expect} from "vitest";
import {bridgeId,supportReceipt,securitySnapshot} from "./central-bridge-contract";
const id="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
describe("central support and SECURITY candidate bridge",()=>{
 it("accepts only the matching durable ticket",()=>{expect(supportReceipt({state:"confirmed",ticket_id:id,status:"open"},id)).toEqual({id,status:"open"});expect(()=>supportReceipt({state:"confirmed",ticket_id:other,status:"open"},id)).toThrow();});
 it("does not fabricate an acknowledgement",()=>{expect(supportReceipt({state:"unavailable"},id)).toBeNull();expect(()=>supportReceipt({ok:true},id)).toThrow();});
 it("returns only explicitly permitted snapshot fields",()=>{expect(securitySnapshot({state:"linked",devices:[{id,label:"Camera",kind:"camera",secret:"never"}],incidents:[]})).toEqual({devices:[{id,label:"Camera",kind:"camera"}],incidents:[]});});
 it("rejects malformed and oversized data",()=>{expect(()=>bridgeId("not-id")).toThrow();expect(()=>securitySnapshot({state:"linked",devices:Array(101).fill({id,label:"x",kind:"camera"}),incidents:[]})).toThrow();expect(securitySnapshot({state:"unavailable"})).toBeNull();});
});
