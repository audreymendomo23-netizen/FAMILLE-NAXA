// Portage KIOSKO, packages/billing-core/src/index.js @ da850b2a141f8d78eeb3a09a92c3681e2da3382f (main).
export function validateMonthlyPrice(v){if(!Number.isSafeInteger(v)||v<0)throw new RangeError("invalid_fcfa_amount");return v}
export function roundDownToHundred(v){if(!Number.isSafeInteger(v)||v<0)throw new RangeError("invalid_fcfa_amount");return Math.floor(v/100)*100}
export function packagePrice(monthly,months){validateMonthlyPrice(monthly);if(months===3)return roundDownToHundred(Math.floor(monthly*27/10));if(months===6)return monthly*5;if(months===12)return monthly*10;throw new RangeError("unsupported_package")}
