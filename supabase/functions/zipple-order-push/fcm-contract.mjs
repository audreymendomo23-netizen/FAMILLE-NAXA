// FCM HTTP v1 boundary for new-order notifications on a single pilot device.
export const zippleProject = "zipple-44457";
const tokenPattern = /^[A-Za-z0-9_:-]{20,4096}$/;
const eventPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function zippleOrderMessage(target, {validateOnly = true, dispatchEnabled = false} = {}) {
  if (!target || !tokenPattern.test(target.token ?? "") || !eventPattern.test(target.eventId ?? "")) {
    throw new Error("INVALID_ZIPPLE_PUSH_TARGET");
  }
  if (validateOnly !== true && (validateOnly !== false || dispatchEnabled !== true)) {
    throw new Error("ZIPPLE_DISPATCH_DISABLED");
  }
  return {
    validate_only: validateOnly,
    message: {
      token: target.token,
      notification: {title:"ZippLe",body:"Une nouvelle commande est disponible."},
      android: {
        ttl:"300s",
        notification: {tag:"zipple-order-"+target.eventId.toLowerCase(),visibility:"PRIVATE"}
      }
    }
  };
}

export async function sendZippleOrder({target,serviceProject,accessToken,validateOnly=true,dispatchEnabled=false,fetchImpl=fetch}) {
  if (serviceProject !== zippleProject || typeof accessToken !== "string" ||
      !/^[A-Za-z0-9._~-]{20,4096}$/.test(accessToken)) throw new Error("INVALID_ZIPPLE_FCM_ACCOUNT");
  const request = zippleOrderMessage(target,{validateOnly,dispatchEnabled});
  const res = await fetchImpl("https://fcm.googleapis.com/v1/projects/"+zippleProject+"/messages:send",{
    method:"POST",headers:{authorization:"Bearer "+accessToken,"content-type":"application/json"},
    body:JSON.stringify(request),signal:AbortSignal.timeout(8000),redirect:"error"
  });
  // Never return the token, event information, provider body or OAuth credentials.
  return {accepted:res.ok,status:res.status,deliveryAttempted:!validateOnly};
}
