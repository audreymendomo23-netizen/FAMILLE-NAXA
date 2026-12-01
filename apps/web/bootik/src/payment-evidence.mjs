const secretMarkers = [
  /\b(?:o[\s.-]*t[\s.-]*p|p[\s.-]*i[\s.-]*n|mot\s+de\s+passe|password|passcode)\b/u,
  /\bcode\s+(?:secret|(?:a\s+)?usage\s+unique)\b/u,
  /\bcode\s+(?:de\s+|d['’]\s*)?(?:verification|securite|authentification|connexion|confirmation)\b/u,
  /\b(?:verification|security|authentication|login|confirmation|one[\s-]+time)\s+code\b/u,
];

export async function fingerprintPaymentSms(raw) {
  const text = raw.trim();
  if (text.length < 12 || text.length > 8000) throw Error('INVALID_PAYMENT_SMS');
  const normalized = text.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase();
  if (secretMarkers.some(marker => marker.test(normalized))) throw Error('INVALID_PAYMENT_SMS');

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function parsePaymentAmount(value) {
  const digits = value.trim();
  const amount = Number(digits);
  return /^\d+$/.test(digits) && Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function parsePaymentDate(value) {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})?$/.exec(value.trim());
  if (!match || (match[4] && !match[3])) throw Error('INVALID_PAYMENT_DATE');

  const [, day, time, seconds = ':00', fraction = '', zone = '+01:00'] = match;
  const local = `${day}T${time}${seconds}`;
  const localDate = new Date(`${local}Z`);
  const timestamp = new Date(`${local}${fraction}${zone}`);
  if (!Number.isFinite(timestamp.getTime()) || !Number.isFinite(localDate.getTime()) ||
      !localDate.toISOString().startsWith(local)) throw Error('INVALID_PAYMENT_DATE');
  return timestamp.toISOString();
}
