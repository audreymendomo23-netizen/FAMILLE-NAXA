import {describe,it,expect} from "vitest";
import {readMediaGrant,mediaPermissionsReduced} from "./meeting-media-contract";
const good={url:"wss://media.example.invalid",token:"aaa.bbb.ccc",expires_in:90};
describe("meeting media grant",()=>{
 it("accepts the existing NS join contract",()=>expect(readMediaGrant(good)).toEqual(good));
 it("rejects insecure, credentialed and path URLs",()=>{for(const url of ["ws://media.example.invalid","wss://user:pass@media.example.invalid","wss://media.example.invalid/path","wss://media.example.invalid?token=x","wss://media.example.invalid/#x"])expect(()=>readMediaGrant({...good,url})).toThrow();});
 it("rejects invalid or overlong tokens and unexpected validity",()=>{for(const token of ["","a.b","a.b.c.d","a. b.c","a".repeat(8192)+".b.c"])expect(()=>readMediaGrant({...good,token})).toThrow();expect(()=>readMediaGrant({...good,expires_in:300})).toThrow();});
});

describe("existing room permission lifecycle",()=>{
 it("invalidates the old join on either permission reduction",()=>{const both={micAllowed:true,screenAllowed:true};expect(mediaPermissionsReduced(both,{...both,micAllowed:false})).toBe(true);expect(mediaPermissionsReduced(both,{...both,screenAllowed:false})).toBe(true);expect(mediaPermissionsReduced(both,{micAllowed:false,screenAllowed:false})).toBe(true);});
 it("does not invalidate unchanged or newly granted rights",()=>{const none={micAllowed:false,screenAllowed:false};expect(mediaPermissionsReduced(none,none)).toBe(false);expect(mediaPermissionsReduced(none,{micAllowed:true,screenAllowed:true})).toBe(false);});
});
