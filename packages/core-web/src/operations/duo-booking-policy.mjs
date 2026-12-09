// Invariant PMS : dates civiles [arrivée, départ), disponibilité locale = indication.
// Reprend le principe du contrat commun booking/manual_review ; seule une transaction serveur peut confirmer.
function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const ms = Date.parse(s+'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === s;
}
function validPeriod(v) { return v && validDate(v.arrival) && validDate(v.departure) && v.arrival < v.departure; }
export function overlap(a,b) {
  if(!validPeriod(a)||!validPeriod(b)) throw new RangeError('INVALID_BOOKING_PERIOD');
  return a.arrival < b.departure && b.arrival < a.departure;
}
export function localBookingDecision(request, reservations, online) {
  if(!validPeriod(request)||typeof request.roomId!=='string'||!request.roomId.trim()||!Array.isArray(reservations)) return 'invalid';
  for(const existing of reservations) {
    if(!existing || typeof existing.roomId!=='string' || !validPeriod(existing)) return 'manual_review';
    if(existing.roomId!==request.roomId || existing.status==='cancelled') continue;
    if(overlap(request,existing)) return 'conflict';
  }
  return online===true ? 'server_confirmation_required' : 'offline_pending';
}
