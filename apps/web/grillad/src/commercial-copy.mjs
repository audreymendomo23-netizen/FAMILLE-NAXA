export function commercialError(error){const s=error?.status;if(s===0)return 'Connexion indisponible — vérifiez avant de réessayer.';if(s===401)return 'Connexion refusée ou session expirée. Reconnectez-vous.';if(s===403)return 'Vous n’avez pas accès à cette opération.';if(s===400)return 'Vérifiez les informations saisies.';if(s===409)return 'Opération à vérifier avant de réessayer.';return 'Opération non confirmée. Vérifiez avant de réessayer.'}

export function authenticationError(error,stage){
 const code=error?.message;
 if(error?.status===0)return 'Connexion indisponible — vérifiez avant de réessayer.';
 if(code==='INVALID_CREDENTIALS')return stage==='first_use'?'Identifiant ou mot de passe provisoire incorrect.':'Identifiant ou mot de passe incorrect.';
 if(code==='ACCOUNT_SETUP_REQUIRED')return 'Première connexion requise. Personnalisez votre mot de passe.';
 if(code==='TEMPORARILY_LOCKED'||error?.status===429)return 'Trop de tentatives. Réessayez plus tard.';
 if(code==='FIRST_USE_REVIEW_REQUIRED'||error?.status===409)return 'Changement non confirmé. Vérifiez votre accès auprès de My NAXA avant de réessayer.';
 if(code==='INVALID_FIRST_USE'||code==='INVALID_LOGIN'||code==='INVALID_PHONE')return 'Vérifiez les informations saisies.';
 if(code==='FIRST_USE_NOT_CONFIGURED'||code==='AUTH_NOT_CONFIGURED'||code==='SERVICE_UNAVAILABLE'||error?.status>=500)return 'Service de connexion indisponible. Réessayez ultérieurement.';
 if(code==='NO_WORKSPACE'||code==='DEVICE_OR_GRANT_DENIED')return 'Accès à votre établissement non autorisé. Contactez votre administrateur.';
 if(code==='INVITATION_DENIED')return 'Invitation non valide ou expirée.';
 return commercialError(error);
}
