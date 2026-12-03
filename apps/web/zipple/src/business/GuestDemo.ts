// Isolated in-memory guest UI demo. No network, credentials, storage or real orders.
type Body=Record<string,unknown>;
const menu={site_id:"demo-site",site_name:"Restaurant ZIPPLE — Démonstration",table_label:"Table 04",table_session_id:"demo-table",space:"restaurant",channel:"table",menu:[
{id:"demo-1",name:"Poulet braisé",price_xaf:3500,category:"Plats",description:"Poulet grillé, accompagnement au choix.",sale_unit:"portion",prep_minutes:20,available:true},
{id:"demo-2",name:"Poisson braisé",price_xaf:4500,category:"Plats",description:"Poisson grillé et sauce maison.",sale_unit:"portion",prep_minutes:25,available:true},
{id:"demo-3",name:"Ndolé",price_xaf:3000,category:"Plats",description:"Spécialité camerounaise.",sale_unit:"portion",prep_minutes:15,available:true},
{id:"demo-4",name:"Plantains frits",price_xaf:1000,category:"Accompagnements",sale_unit:"portion",prep_minutes:10,available:true},
{id:"demo-5",name:"Jus de gingembre",price_xaf:1000,category:"Boissons",sale_unit:"verre",prep_minutes:3,available:true},
{id:"demo-6",name:"Eau minérale",price_xaf:500,category:"Boissons",sale_unit:"bouteille",prep_minutes:1,available:true},
{id:"demo-7",name:"Salade de fruits",price_xaf:1500,category:"Desserts",sale_unit:"portion",prep_minutes:5,available:false}
]};
export function createGuestDemo(){
 let order:any=null, requestId:unknown=null, support:any={}, feedback=false;
 const read=()=>({...order,server_now:new Date().toISOString()});
 return async(action:string,body:Body={})=>{
  switch(action){
   case "guest_open":return {guest_token:"demo-local-only",menu};
   case "guest_menu":return {data:menu};
   case "guest_order_create":{
    if(order){if(body.request_id===requestId)return {data:read()};throw Error("DEMO_ALREADY_ORDERED")}
    if(!Array.isArray(body.lines)||!body.lines.length)throw Error("DEMO_EMPTY");
    const commercial_lines=body.lines.map((l:any)=>{const item=menu.menu.find(i=>i.id===l.item_id);if(!item?.available||!Number.isSafeInteger(l.qty)||l.qty<1||l.qty>1000)throw Error("DEMO_INVALID");return {item_id:item.id,name:item.name,qty:l.qty,price_xaf:item.price_xaf,note:String(l.note??"").slice(0,500),choices:[]};});
    const now=new Date();requestId=body.request_id;order={id:"demo-order",number:"DEMO-001",created_at:now.toISOString(),promised_at:new Date(now.getTime()+20*60000).toISOString(),channel:"table",status:"preparing",payment_status:"unpaid",paid:false,total_xaf:commercial_lines.reduce((n,l)=>n+l.price_xaf*l.qty,0),commercial_lines,lines:[{item_id:"demo-kitchen",post:"Cuisine",state:"preparing"}]};return {data:read()};
   }
   case "guest_order_read":if(!order||body.order_id!==order.id)throw Error("DEMO_NOT_FOUND");return {data:read()};
   case "guest_receipt":return {data:{available:false}};
   case "guest_served":if(!order||body.order_id!==order.id)throw Error("DEMO_NOT_FOUND");order={...order,status:"served",guest_served_at:new Date().toISOString(),lines:[{item_id:"demo-kitchen",post:"Cuisine",state:"served"}]};return {data:order.guest_served_at};
   case "guest_support_read":return {data:support};
   case "guest_support_create":support={message:String(body.message??"").slice(0,500),reply:"Réponse fictive : merci pour votre demande."};return {data:support};
   case "guest_feedback":feedback=true;return {data:feedback};
   default:throw Error("DEMO_ACTION_NOT_AVAILABLE");
  }
 };
}
