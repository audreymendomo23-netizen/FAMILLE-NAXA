import {createIdentityBoundCommandHttp} from '../../../../packages/core-web/src/operations/duo-postgres-http.mjs';
import {hotelCommandHandlers} from './command-handlers.mjs';
// Candidate factory; not mounted or deployed.
export const createHotelIdentityHttp=options=>createIdentityBoundCommandHttp({...options,appId:'naxa-hotel',handlers:hotelCommandHandlers});
