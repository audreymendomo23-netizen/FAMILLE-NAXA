// Adaptation du contrôle de périmètre NAXA Services + contrat SyncEnvelope.
// Filtre local défensif uniquement : ne remplace jamais Auth/RLS côté serveur.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const valid = (x) => typeof x === "string" && uuid.test(x);
const same = (a,b) => valid(a) && valid(b) && a.toLowerCase() === b.toLowerCase();
export function isCampusScopedEvent(event, session) {
  if (!event || !session || event.appId !== "campus237" || session.appId !== "campus237") return false;
  if (!same(event.organizationId, session.organizationId) || !same(event.actorId, session.actorId) || !same(event.deviceId, session.deviceId)) return false;
  // Fail closed: aucun accès global implicite, y compris sans lieu.
  if (!Array.isArray(session.locationIds) || !valid(event.locationId)) return false;
  return session.locationIds.some(id => same(id, event.locationId));
}
