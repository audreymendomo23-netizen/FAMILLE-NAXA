import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=JSON.parse(readFileSync(new URL('./ns-password-hosted-candidate.json',import.meta.url),'utf8'));
test('NAXA SERVICES hosted candidate alters only the requested personal-password validation and help message',()=>{
 const old='newPassword.length < 10 || newPassword.length > 256';
 const rule='Array.from(newPassword).length < 8 || Array.from(newPassword).length > 64 || new TextEncoder().encode(newPassword).length > 72 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword) || newPassword === currentPassword';
 const candidate=b.files.find(f=>f.name===b.entrypoint).content;
 assert.equal(b.version,49);assert.equal(b.previousIndex.split(old).length,2);
 assert.equal(candidate,b.previousIndex.replace(old,rule).replace("Le nouveau mot de passe doit contenir au moins 10 caractères.","Le nouveau mot de passe doit contenir 8 à 64 caractères, dont une majuscule, une minuscule et un chiffre, et être différent du mot de passe actuel."));
 const deny=new Function('newPassword','currentPassword','return '+rule);
 assert.equal(deny('Naxa2027','OldPassword99'),false);
 for(const v of ['Naxa202','naxa2027','NAXA2027','NaxaTest','A1a'+'é'.repeat(35),'A1a'+'x'.repeat(62),'OldPassword99'])assert.equal(deny(v,'OldPassword99'),true,v);
});
