// Portage KIOSKO, apps/web/zipple/src/business/central-support-request.mjs @ cae6f0c78fcefb007f2558e8c0c92b1c1b9e69cc (work/zipple-refonte-experiences-metier-20261208).
// Existing workspace_write contract. Preserve both idempotency keys across uncertain responses.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function supportDraft({subject,description,category,consent},makeId=()=>crypto.randomUUID()){
 const title=subject.trim(),detail=description.trim();
 if(!title||title.length>160||!detail||detail.length>1000||!["account","payment","technical","other"].includes(category)||consent!==true)throw Error("INVALID_SUPPORT_DRAFT");
 return {title,detail,category,createKey:makeId(),forwardKey:makeId(),ticket:null};
}
