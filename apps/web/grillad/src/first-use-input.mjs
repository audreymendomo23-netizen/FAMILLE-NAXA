// Client-only format check; the gateway remains the authority for identity and permissions.
export function centralIdentifier(value,readableEnabled=false){
 const raw=String(value??'').trim();
 if(/^gr-[0-9a-f]{20}$/i.test(raw))return raw.toLowerCase();
 if(readableEnabled!==true||!/^gr-[a-z]+(?:-[a-z]+)*(?:-(?:[2-9]|[1-9][0-9]{1,5}))?$/i.test(raw))return null;
 const upper=raw.toUpperCase(),m=/^GR-([A-Z]+(?:-[A-Z]+)*)(?:-([2-9]|[1-9][0-9]{1,5}))?$/.exec(upper);
 return m&&m[1].length>=2&&m[1].length<=40?upper:null;
}
// No browser persistence. Validate the alias and password fields before any request.
export function firstUseError(form,readableEnabled=false){
 const phone=centralIdentifier(form.get('phone'),readableEnabled);
 const password=String(form.get('password')??''),next=String(form.get('new_password')??'');
 const validTemporary=v=>v.length>=12&&new TextEncoder().encode(v).length<=72;
 const validPersonal=v=>Array.from(v).length>=8&&Array.from(v).length<=64&&new TextEncoder().encode(v).length<=72&&/[a-z]/.test(v)&&/[A-Z]/.test(v)&&/[0-9]/.test(v);
 if(!phone)return 'Vérifiez votre identifiant My NAXA.';
 if(!validTemporary(password))return 'Vérifiez le mot de passe provisoire reçu.';
 if(!validPersonal(next))return 'Le nouveau mot de passe doit contenir 8 à 64 caractères, dont une majuscule, une minuscule et un chiffre.';
 if(password===next)return 'Le nouveau mot de passe doit être différent du mot de passe provisoire.';
 if(next!==String(form.get('confirm')??''))return 'Les mots de passe ne correspondent pas.';
 return null;
}
export function firstUseInput(form,readableEnabled=false){
 if(firstUseError(form,readableEnabled))return null;
 return {action:'first_use',phone:centralIdentifier(form.get('phone'),readableEnabled),password:String(form.get('password')??''),new_password:String(form.get('new_password')??'')};
}
