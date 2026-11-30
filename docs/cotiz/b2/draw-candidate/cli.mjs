// Local laboratory operator CLI; role keys must be independently controlled.
import {readFile} from 'node:fs/promises';
import {DrawStore} from './store.mjs';
import {commitment,signApproval,signContest,signResolution,verifyCertificate} from './protocol.mjs';
const [cmd,root,trustPath,cycle,...args]=process.argv.slice(2);
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const key=p=>readFile(p,'utf8');
try{
 const trust=await json(trustPath),store=new DrawStore(root,trust);let result;
 switch(cmd){
 case 'freeze': {const m=await store.freeze({...await json(args[0]),cycle});result={manifest:m,commitment:commitment(m)};break}
 case 'approve': {const [role,keyFile]=args,m=await store.manifest(cycle);result=await store.approve(cycle,signApproval(m,role,trust[role].id,Date.now(),await key(keyFile)));break}
 case 'receipt': result=await store.receipt(cycle);break;
 case 'finalize': result=await store.finalize(cycle,args[0]?await json(args[0]):undefined);break;
 case 'certificate': result=await store.certificate(cycle);break;
 case 'verify': result=await verifyCertificate(await json(args[0]),trust,args[1]);break;
 case 'contest': {const [actor,code,evidenceHash,keyFile]=args,m=await store.manifest(cycle);result=await store.contest(cycle,signContest(m,actor,code,evidenceHash,Date.now(),await key(keyFile)));break}
 case 'resolve': {const [actor,decision,noteHash,keyFile]=args,m=await store.manifest(cycle),c=await store.get(cycle,'contest-'+actor+'.json');result=await store.resolveContest(cycle,actor,signResolution(m,c,trust.controller.id,decision,noteHash,Date.now(),await key(keyFile)));break}
 case 'status': result=await store.status(cycle);break;
 default:throw Error('COMMAND_UNKNOWN');
 }
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error('DRAW_REFUSED: '+e.message);process.exitCode=1}
