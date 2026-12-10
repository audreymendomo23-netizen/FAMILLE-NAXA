import {createBookExchangePostgres,createBookParentAuthorizer} from './book-exchange-postgres.mjs';
import {createBookExchangeHttp} from './book-exchange-http.mjs';
import {createProfessionalHttp} from '../../../../packages/core-web/src/operations/duo-professional-http.mjs';
import {createCampusIdentityHttp} from './identity-command-http.mjs';
import {reconcileSchoolPayment} from './payment-transaction.mjs';
import {createSchoolPaymentPostgres} from './payment-postgres-repository.mjs';
import {repairTransferPostgres} from './transfer-repair-postgres.mjs';
const executeBusiness=({operation,command,options})=>operation==='payment'?reconcileSchoolPayment({command,repository:createSchoolPaymentPostgres(options)}):operation==='transfer.repair'?repairTransferPostgres({command,options}):Promise.resolve({status:'review_required'});
export const createCampusProfessionalHttp=options=>{const professional=createProfessionalHttp({...options,appId:'campus237',commandHandler:createCampusIdentityHttp(options),executeBusiness});const service=options.bookExchangePool?createBookExchangePostgres({pool:options.bookExchangePool,authorize:createBookParentAuthorizer(options),clock:options.clock}):null;const books=service?createBookExchangeHttp({origin:options.origin,service,clock:options.clock}):options.bookExchangeLab&&typeof options.resolveBookParentSession==='function'?createBookExchangeHttp({origin:options.origin,lab:options.bookExchangeLab,resolveSession:options.resolveBookParentSession,clock:options.clock}):null;return req=>new URL(req.url).pathname==='/api/campus/book-exchange'?(books?books(req):new Response(JSON.stringify({status:'unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}})):professional(req)};
