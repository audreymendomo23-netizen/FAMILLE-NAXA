// Synthetic UI fixture; real authorization and persistence are tested separately in PostgreSQL.
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {SupportAgentPanel,CustomerSupportPanel} from "../src/support-workflow-panel";
import "../src/kiosko.css";
const u=(n:number)=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0"),org=u(1),app=u(2),site=u(3),client=u(4),agent=u(5),id=u(6),stamp="2026-12-10T09:00:00Z";
const scope={appCode:"kiosko",orgId:org,appId:app,siteId:site,userId:client};
const ticket={id,subject:"Ticket synthétique",description:"Diagnostic synthétique",status:"open",updated_at:stamp},messages:any[]=[],history:any[]=[];
function handler(actor:string){return async(op:string,p:any)=>{
 const base={org_id:org,app_id:app,site_id:site,actor,finance_access:false},party=actor===agent?"agent":"customer";
 if(op==="support_agent_context"&&actor===agent)return {actor,app_id:app,finance_access:false,sites:[{org_id:org,site_id:site,name:"Site de recette"}]};
 if(p.p_org!==org||p.p_app!==app||p.p_site!==site)throw Error("SCOPE");
 if(op==="support_agent_queue"&&actor===agent)return {...base,rows:ticket.status==="closed"?[]:[{...ticket}]};
 if(op==="close_support_ticket"&&actor===client&&p.p_id===id&&ticket.status==="resolved"){ticket.status="closed";return {...base,event_id:id,status:"closed",updated_at:stamp}}
 if(p.p_ticket!==id)throw Error("TICKET");
 if(op==="support_timeline"&&actor===client)return {...base,ticket_id:id,rows:[...history].reverse()};
 if(op==="support_messages_snapshot")return {...base,ticket_id:id,party,truncated:false,rows:messages.map(({content,...row})=>row)};
 if(op==="support_send_message"&&["open","in_progress","waiting_user"].includes(ticket.status)){
  let m=messages.find(x=>x.event_id===p.p_id);if(!m){m={event_id:p.p_id,sender:party,body:p.p_body,attachment_name:p.p_filename,attachment_bytes:new TextEncoder().encode(p.p_attachment).length,created_at:stamp,content:p.p_attachment};messages.push(m)}
  const {content,...row}=m;return {...base,ticket_id:id,...row};
 }
 if(op==="support_attachment"){const m=messages.find(x=>x.event_id===p.p_id);if(!m?.attachment_name)throw Error("FILE");return {...base,ticket_id:id,event_id:m.event_id,name:m.attachment_name,content:m.content,mime:"text/plain"}}
 if(op==="support_transition"&&actor===agent&&p.p_from===ticket.status){const row={event_id:p.p_id,previous_status:p.p_from,status:p.p_to,reason:p.p_reason,created_at:stamp};history.push(row);ticket.status=p.p_to;return {...base,ticket_id:id,...row}}
 throw Error("OP");
}}
const clientInvoke=handler(client),agentInvoke=handler(agent);
function Fixture(){const [tickets,T]=useState([{...ticket}]);const refresh=async()=>T([{...ticket}]);return <main className="k-shell"><section aria-label="Client"><button onClick={refresh}>Actualiser côté client</button><CustomerSupportPanel scope={scope} invoke={clientInvoke} tickets={tickets} onRefresh={refresh} disabled={false}/></section><section aria-label="Agent"><SupportAgentPanel context={{actor:agent,app_id:app}} invoke={agentInvoke}/></section></main>}
createRoot(document.getElementById("root")!).render(<Fixture/>);
