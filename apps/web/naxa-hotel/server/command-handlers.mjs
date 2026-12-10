import {bindDomainHandler} from '../../../../packages/core-web/src/operations/duo-domain-handler.mjs';
import {hotelPermission} from './hotel-permissions-p04.mjs';
import {linenTransfer} from '../src/linen-transfer.mjs';
import {prepareRoomTransition} from '../src/room-operations.mjs';
export function linenHandler({current,command,actor,role,data},linenTransfer){
 const stock=current.data;
 if(!stock||stock.id!==current.id||stock.version!==current.version||stock.organizationId!==command.organizationId||stock.siteId!==command.siteId)return {status:'rejected',reason:'INVALID_STOCK'};
 return linenTransfer({stock,actor:{id:actor.userId,role,organizationId:command.organizationId,siteId:command.siteId},event:{id:command.commandId,expectedVersion:command.expectedVersion,quantity:data.quantity,from:data.from,to:data.to,reason:data.reason},seenIds:[]});
}
export function roomHandler({current,command,actor,role,data},prepareRoomTransition){
 const room=current.data;
 if(!room||room.id!==current.id||room.version!==current.version||room.organizationId!==command.organizationId||room.siteId!==command.siteId||!['clean','inspect'].includes(data.action))return {status:'rejected',reason:'ROOM_ACTION_NOT_ENABLED'};
 if(data.action==='clean'&&!hotelPermission({actor:{id:actor.userId,verified:true,role,organizationId:command.organizationId,siteId:command.siteId},action:'room.clean',row:room}))return {status:'rejected',reason:'ROOM_ASSIGNMENT_REQUIRED'};
 return prepareRoomTransition({room,actor:{id:actor.userId,role,organizationId:command.organizationId,siteId:command.siteId},action:data.action,expectedVersion:command.expectedVersion});
}
export const hotelCommandHandlers=Object.freeze({'linen.transfer':bindDomainHandler({appId:'naxa-hotel',action:'linen.transfer',kind:'linen_stock',run:x=>linenHandler(x,linenTransfer)}),'room.transition':bindDomainHandler({appId:'naxa-hotel',action:'room.transition',kind:'room',run:x=>roomHandler(x,prepareRoomTransition)})});
