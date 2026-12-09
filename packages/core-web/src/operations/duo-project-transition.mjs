const scope=(a,b)=>['appId','organizationId','siteId'].every(k=>a[k]===b[k]);
export function projectDuoTransition(current,command,result,nextVersion){
  if(!current||!scope(current,command)||current.id!==command.aggregateId||current.version!==command.expectedVersion||!current.data||current.data.id!==current.id||current.data.version!==current.version||result.status!=='ready_for_server_transaction'||result.expectedVersion!==current.version||nextVersion!==current.version+1)throw Error('PROJECTION_MISMATCH');
  const data={...current.data,version:nextVersion};
  switch(command.action){
   case 'linen.transfer':if(command.appId!=='naxa-hotel'||current.kind!=='linen_stock'||result.stockId!==current.id||!scope({...result,appId:command.appId},command)||!result.counts)throw Error('PROJECTION_MISMATCH');data.counts=result.counts;break;
   case 'room.transition':if(command.appId!=='naxa-hotel'||current.kind!=='room'||result.roomId!==current.id||result.from!==data.status||!['vacant_clean','inspected'].includes(result.to))throw Error('PROJECTION_MISMATCH');data.status=result.to;break;
   case 'teacher.transition':if(command.appId!=='campus237'||current.kind!=='lesson'||result.lessonId!==current.id||result.schoolId!==command.siteId||result.from!==data.state||!['confirmed','in_progress','completed','absence_reported','absence_confirmed'].includes(result.to)||!Number.isSafeInteger(result.at)||result.at<=data.updatedAt)throw Error('PROJECTION_MISMATCH');data.state=result.to;data.updatedAt=result.at;break;
   case 'library.return':if(command.appId!=='campus237'||current.kind!=='book_copy'||result.action!=='return_book'||result.resourceId!==current.id||result.schoolId!==command.siteId||result.loanId!==data.loanId||result.studentId!==data.borrowerId||data.status!=='on_loan')throw Error('PROJECTION_MISMATCH');data.status='available';data.borrowerId=null;data.loanId=null;data.dueAt=null;break;
   default:throw Error('PROJECTION_MISMATCH');
  }
  return {...current,version:nextVersion,data};
 }
