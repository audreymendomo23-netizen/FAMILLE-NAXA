export const targetProject = "bootik-819ae";
export const orderChannel = "bootik_orders";

export function orderMessage(token, deliveryId) {
  return {message: {
    token,
    notification: {title: "BOOTIK", body: "Une commande a été mise à jour. Ouvrez BOOTIK pour la consulter."},
    android: {ttl: "300s", notification: {channel_id: orderChannel, tag: deliveryId}}
  }};
}

export function classifyFcm(status, details) {
  if (status >= 200 && status < 300) return "ok";
  if (status === 404 && Array.isArray(details) &&
      details.some(d => d?.["@type"] === "type.googleapis.com/google.firebase.fcm.v1.FcmError" &&
        d?.errorCode === "UNREGISTERED")) return "unregistered";
  if ([408, 429].includes(status) || status >= 500) return "retry";
  return "permanent";
}
