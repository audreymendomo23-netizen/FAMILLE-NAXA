// CDC §16.2: assigned bus trip boarding/alighting, candidate gate-event pattern; no child GPS, no actual notification.
export function transportScan({trip,assignment,actor,event,previous,seenIds}={}){
 const id=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
 const reject=reason=>({status:'rejected',reason});
 if(!trip||trip.status!=='active'||!['id','schoolId','vehicleId'].every(k=>id(trip[k]))||!assignment||assignment.active!==true||assignment.tripId!==trip.id||assignment.schoolId!==trip.schoolId||!id(assignment.studentId)||!Array.isArray(assignment.stopIds)||!actor||actor.schoolId!==trip.schoolId||actor.tripId!==trip.id||actor.role!=='bus_attendant'||!id(actor.id)||!id(actor.deviceId))return reject('SCOPE_OR_ASSIGNMENT');
 if(!event||!id(event.id)||event.deviceId!==actor.deviceId||event.studentId!==assignment.studentId||!assignment.stopIds.includes(event.stopId)||!['board','alight'].includes(event.direction)||event.badgeVerified!==true||!Number.isSafeInteger(event.at)||event.at<0||typeof event.online!=='boolean'||!Array.isArray(seenIds)||seenIds.includes(event.id))return reject('INVALID_SCAN');
 if(previous){if(previous.tripId!==trip.id||previous.studentId!==assignment.studentId||!['board','alight'].includes(previous.direction)||!Number.isSafeInteger(previous.at)||previous.at>=event.at||previous.direction===event.direction)return reject('INCONSISTENT_SEQUENCE')}else if(event.direction!=='board')return reject('MISSING_BOARDING');
 return {status:event.online?'ready_for_server_transaction':'offline_pending',eventId:event.id,tripId:trip.id,schoolId:trip.schoolId,studentId:assignment.studentId,stopId:event.stopId,actorId:actor.id,direction:event.direction,occurredAt:event.at,notification:'await_server_confirmation',delayed:!event.online};
}
