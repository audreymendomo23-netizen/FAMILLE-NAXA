import {createProfessionalHttp} from '../../../../packages/core-web/src/operations/duo-professional-http.mjs';
import {createCampusIdentityHttp} from './identity-command-http.mjs';
import {reconcileSchoolPayment} from './payment-transaction.mjs';
import {createSchoolPaymentPostgres} from './payment-postgres-repository.mjs';
import {repairTransferPostgres} from './transfer-repair-postgres.mjs';
const executeBusiness=({operation,command,options})=>operation==='payment'?reconcileSchoolPayment({command,repository:createSchoolPaymentPostgres(options)}):operation==='transfer.repair'?repairTransferPostgres({command,options}):Promise.resolve({status:'review_required'});
export const createCampusProfessionalHttp=options=>createProfessionalHttp({...options,appId:'campus237',commandHandler:createCampusIdentityHttp(options),executeBusiness});
