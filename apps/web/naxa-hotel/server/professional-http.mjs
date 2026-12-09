import {createProfessionalHttp} from '../../../../packages/core-web/src/operations/duo-professional-http.mjs';
import {createHotelIdentityHttp} from './identity-command-http.mjs';
import {executeReception} from './reception-transaction.mjs';
import {createReceptionPostgres} from './reception-postgres-repository.mjs';
import {closeNightPostgres} from './night-postgres-transaction.mjs';
const executeBusiness=({operation,command,options})=>operation==='reception'?executeReception({command,repository:createReceptionPostgres(options)}):operation==='night.close'?closeNightPostgres({command,options}):Promise.resolve({status:'review_required'});
export const createHotelProfessionalHttp=options=>createProfessionalHttp({...options,appId:'naxa-hotel',commandHandler:createHotelIdentityHttp(options),executeBusiness});
