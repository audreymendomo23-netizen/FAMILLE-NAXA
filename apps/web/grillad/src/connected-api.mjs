const hostedReplay='https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/grillad-replay';
export function configuredEndpoint(url,key){if(!url||!key)return false;try{const u=new URL(url);if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||(u.pathname!=='/functions/v1/grillad'&&!(u.href===hostedReplay&&import.meta.env?.VITE_GRILLAD_HOSTED_REPLAY==='1'&&globalThis.location?.origin==='http://127.0.0.1:4181'))||u.username||u.password||u.port||u.search||u.hash)return false;if(key.startsWith('sb_publishable_'))return true;const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return payload.role==='anon'}catch{return false}}
export class ApiError extends Error{constructor(status,code){super(code);this.status=status}}

function sameEvent(receiptId, requestId) {
  return typeof receiptId === 'string' && typeof requestId === 'string' &&
    receiptId.toLowerCase() === requestId.toLowerCase();
}

function matchesBatchReceipt(request, receipt) {
  const lines = request.lines;
  return Array.isArray(lines) && lines.length > 0 && sameEvent(receipt?.id, request.event) &&
    receipt.count === lines.length && Array.isArray(receipt.results) &&
    receipt.results.length === lines.length &&
    receipt.results.every((result, index) => sameEvent(result?.id, lines[index]?.event));
}

function confirmsOfflineRequest(request, receipt) {
  if (request.action === 'offline_batch') return matchesBatchReceipt(request, receipt);
  if (request.action !== 'offline_cancel') return true;
  if (receipt?.status === 'cancelled') return sameEvent(receipt.id, request.event);
  return receipt?.status === 'committed' && matchesBatchReceipt(request, receipt.result);
}

// Public direct and multi-partner orders must never acknowledge a different request.
function confirmsConnectRequest(request, receipt) {
  const isOrder = ['connect_submit','connect_status'].includes(request.action) ||
    (request.action === 'market_request' && ['submit','status'].includes(request.operation));
  if (!isOrder) return true;
  return sameEvent(receipt?.id, request.order) &&
    ['submitted','accepted','preparing','ready','handed','refused','cancelled'].includes(receipt.status) &&
    Number.isSafeInteger(receipt.total) && receipt.total >= 0;
}

export function client(url, key, fetcher = fetch) {
  if (!configuredEndpoint(url, key)) throw Error('Configuration GRILLAD invalide');
  return async (body, access) => {
    let response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', apikey: key, ...(access ? {Authorization: 'Bearer ' + access} : {})},
        body: JSON.stringify(body),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new ApiError(0, 'Connexion indisponible — vérifier avant de répéter');
    }

    const envelope = await response.json().catch(() => null);
    if (!response.ok || !envelope || !Object.hasOwn(envelope, 'result')) {
      throw new ApiError(response.status, envelope?.error || 'SERVICE_UNAVAILABLE');
    }
    if (!confirmsOfflineRequest(body, envelope.result)) {
      throw new ApiError(response.status, 'OFFLINE_RECEIPT_UNCONFIRMED');
    }
    if (!confirmsConnectRequest(body, envelope.result)) {
      throw new ApiError(response.status, 'CONNECT_RECEIPT_UNCONFIRMED');
    }
    return envelope.result;
  };
}

export function periodBounds(day,period){const d=new Date(day+'T00:00:00Z');if(period==='semaine')d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));if(period==='mois')d.setUTCDate(1);if(period==='annee')d.setUTCMonth(0,1);return {from:d.toISOString().slice(0,10),to:day}}
