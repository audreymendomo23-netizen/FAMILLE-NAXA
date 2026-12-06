// Port ciblé de la normalisation BOOTIK SmsPaymentParser ; aucune règle opérateur validée.
// Préfiltre défensif pour fixtures synthétiques. Ne retourne jamais le corps, le PIN ou l'OTP.
const normalize = (s) => s.normalize('NFD').replace(/\p{Mn}+/gu,'').replace(/\s+/gu,' ').trim().toLowerCase();
const sensitive = /\b(?:otp|pin|password|mot de passe|code (?:secret|de verification|de securite|de confirmation|confidentiel)|verification code|security code|one[ -]time (?:password|code)|passcode)\b/u;
export function classifySmsIntake(sender, body, allowedSenders) {
  if (typeof sender !== 'string' || typeof body !== 'string' || body.length < 1 || body.length > 8000 || !Array.isArray(allowedSenders)) return 'rejected';
  if (!allowedSenders.some(s => typeof s === 'string' && s.length > 0 && s === sender)) return 'rejected_sender';
  if (sensitive.test(normalize(body))) return 'rejected_sensitive';
  // Aucun SMS n'est automatiquement reconnu ni comptabilisé sans corpus opérateur validé.
  return 'manual_review';
}
