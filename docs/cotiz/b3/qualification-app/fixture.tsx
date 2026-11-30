import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {B3Pages} from './src/B3Pages';
import './src/cotiz.css';
import data from './b3-cases.json';
const calls:any[]=[];let reject=false;
(window as any).__b3={calls,failNext:()=>{reject=true}};
async function call(action:string,payload:Record<string,unknown>,id?:string){
 calls.push({action,payload,id});
 if(action==='b3_page_read')return payload.group_id===data.groups[0].id?data.fixture:{};
 if(reject){reject=false;throw Error('Refus de recette')}
 return {state:'fixture_ack',action,id:'fixture-document',facts:{source:'fixture'},fingerprint:'fixture_only'};
}
function Fixture(){const [en,setEn]=useState(false);return <><button onClick={()=>setEn(x=>!x)}>FR/EN</button><B3Pages groups={data.groups} en={en} call={call}/></>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
