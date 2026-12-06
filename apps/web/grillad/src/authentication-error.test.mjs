import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticationError,commercialError} from './commercial-copy.mjs';
import {firstUseError,firstUseInput} from './first-use-input.mjs';
test('authentication errors distinguish incorrect credential, required setup, throttling and service outage without account enumeration',()=>{
 assert.equal(authenticationError({status:401,message:'INVALID_CREDENTIALS'},'login'),'Identifiant ou mot de passe incorrect.');
 assert.equal(authenticationError({status:401,message:'INVALID_CREDENTIALS'},'first_use'),'Identifiant ou mot de passe provisoire incorrect.');
 assert.match(authenticationError({status:403,message:'ACCOUNT_SETUP_REQUIRED'},'login'),/Première connexion requise/);
 assert.match(authenticationError({status:503,message:'SERVICE_UNAVAILABLE'},'first_use'),/Service de connexion indisponible/);
 assert.match(authenticationError({status:429,message:'TEMPORARILY_LOCKED'},'first_use'),/Trop de tentatives/);
 assert.match(authenticationError({status:409,message:'FIRST_USE_REVIEW_REQUIRED'},'first_use'),/Changement non confirmé/);
 assert.match(commercialError({status:503}),/Opération non confirmée/);
});
test('first-use validation identifies mismatch and never sends confirmation or additional fields',()=>{
 const fields={phone:'GR-1234567890ABCDEF1234',password:'FixtureTemp-12345!',new_password:'FixtureNew-67890!',confirm:'wrong'};
 const form=f=>({get:k=>f[k]??null});
 assert.equal(firstUseError(form(fields)),'Les mots de passe ne correspondent pas.');
 assert.equal(firstUseInput(form(fields)),null);
 assert.deepEqual(firstUseInput(form({...fields,confirm:fields.new_password,extra:'unused'})),{action:'first_use',phone:'gr-1234567890abcdef1234',password:fields.password,new_password:fields.new_password});
});
