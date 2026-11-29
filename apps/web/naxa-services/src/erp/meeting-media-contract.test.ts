import {describe,it,expect} from "vitest";
import {readMediaGrant} from "./meeting-media-contract";
const good={url:"wss://media.example.invalid",token:"aaa.bbb.ccc",expires_in:90};
describe("meeting media grant",()=>{
 it("accepts the existing NS join contract",()=>expect(readMediaGrant(good)).toEqual(good));
 it("rejects insecure, credentialed and path URLs",()=>{for(const url of ["ws://media.example.invalid","wss://user:pass@media.example.invalid","wss://media.example.invalid/path","wss://media.example.invalid?token=x","wss://media.example.invalid/#x"])expect(()=>readMediaGrant({...good,url})).toThrow();});
 it("rejects invalid or overlong tokens and unexpected validity",()=>{for(const token of ["","a.b","a.b.c.d","a. b.c","a".repeat(8192)+".b.c"])expect(()=>readMediaGrant({...good,token})).toThrow();expect(()=>readMediaGrant({...good,expires_in:300})).toThrow();});
});
