// No browser persistence. Validate the alias and password fields before any request.
export function firstUseError(form){
 const phone=String(form.get('phone')??'').trim().toLowerCase();
 const password=String(form.get('password')??''),next=String(form.get('new_password')??'');
 const validTemporary=v=>v.length>=12&&new TextEncoder().encode(v).length<=72;
 const validPersonal=v=>Array.from(v).length>=8&&Array.from(v).length<=64&&new TextEncoder().encode(v).length<=72&&/[a-z]/.test(v)&&/[A-Z]/.test(v)&&/[0-9]/.test(v);
 if(!/^gr-[0-9a-f]{20}$/.test(phone))return 'Vérifiez votre identifiant My NAXA.';
 if(!validTemporary(password))return 'Vérifiez le mot de passe provisoire reçu.';
 if(!validPersonal(next))return 'Le nouveau mot de passe doit contenir 8 à 64 caractères, dont une majuscule, une minuscule et un chiffre.';
 if(password===next)return 'Le nouveau mot de passe doit être différent du mot de passe provisoire.';
 if(next!==String(form.get('confirm')??''))return 'Les mots de passe ne correspondent pas.';
 return null;
}
export function firstUseInput(form){
 if(firstUseError(form))return null;
 return {action:'first_use',phone:String(form.get('phone')??'').trim().toLowerCase(),password:String(form.get('password')??''),new_password:String(form.get('new_password')??'')};
}
