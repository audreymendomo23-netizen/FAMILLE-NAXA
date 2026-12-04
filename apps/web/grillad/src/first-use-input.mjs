// No browser persistence; only a validated request with three explicit password fields.
export function firstUseInput(form){
 const phone=String(form.get('phone')??'').trim().toLowerCase();
 const password=String(form.get('password')??''),new_password=String(form.get('new_password')??'');
 const valid=v=>v.length>=12&&new TextEncoder().encode(v).length<=72;
 if(!/^gr-[0-9a-f]{20}$/.test(phone)||!valid(password)||!valid(new_password)||password===new_password||new_password!==String(form.get('confirm')??''))return null;
 return {action:'first_use',phone,password,new_password};
}
