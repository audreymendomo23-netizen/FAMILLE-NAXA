// Development-only synthetic server. No hosted endpoint or credentials.
import React from "react";
import {createRoot} from "react-dom/client";
import {ConnectedWorkspace} from "../src/connected-workspace";
import "../src/kiosko.css";
const u=(n:number)=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0"),org=u(1),app=u(2),site=u(3),actor=u(4),base={org_id:org,app_id:app,site_id:site},store="kiosko-browser-synthetic";
async function invoke(op:string,p:any){
 const s:any=JSON.parse(sessionStorage.getItem(store)||JSON.stringify({cash:50000,om:50000,mtn:50000,version:0,journal:{},suppliers:{}}));
 const save=()=>sessionStorage.setItem(store,JSON.stringify(s));
 if(op==="workspace_context")return {app_code:"kiosko",app_id:app,actor,sites:[{org_id:org,site_id:site,name:"Site de recette",read:true,write:true}],billing_orgs:[]};
 if(p.p_org!==org||p.p_app!==app||p.p_site!==site)throw Error("42501");
 if(op==="read_treasury")return {...base,cash:s.cash,om:s.om,mtn:s.mtn,version:s.version,shift_open:true};
 if(op==="workspace_records")return {...base,section:p.p_section,truncated:false,rows:p.p_section==="suppliers"?Object.values(s.suppliers):[]};
 if(op==="post_manual"){if(s.journal[p.p_event])return s.journal[p.p_event];if(p.p_version!==s.version||p.p_kind!=="deposit"||p.p_network!=="OM")throw Error("40001");s.cash+=p.p_amount;s.om-=p.p_amount;s.version++;s.journal[p.p_event]={...base,event_id:p.p_event,actor,kind:p.p_kind,network:p.p_network,amount:p.p_amount,expected_version:p.p_version,result_version:s.version,status:"recorded_unverified",cash_after:s.cash,om_after:s.om,mtn_after:s.mtn,shift_open:true,counted:null,variance:null};save();throw Error("SYNTHETIC_LOST_RESPONSE")}
 if(op==="create_supplier"){if(s.suppliers[p.p_id])return s.suppliers[p.p_id];s.suppliers[p.p_id]={...base,supplier_id:p.p_id,name:p.p_name.trim(),actor};save();throw Error("SYNTHETIC_LOST_RESPONSE")}
 throw Error("INVALID_FIXTURE_OPERATION");
}
createRoot(document.getElementById("root")!).render(<ConnectedWorkspace invoke={invoke}/>);
