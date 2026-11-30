export const validReferral=code=>typeof code==="string"&&/^LYR-[A-F0-9]{24}$/.test(code);
export function referralLink(code){if(!validReferral(code))throw Error("invalid referral");return "https://loyable.naxa.cm/parrainage?ref="+code}
export function readReferral(url){try{const u=new URL(url);if(u.pathname!=="/parrainage"||u.searchParams.size!==1||u.hash||!validReferral(u.searchParams.get("ref")))return "";return u.searchParams.get("ref")}catch{return ""}}
