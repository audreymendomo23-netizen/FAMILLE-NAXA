import {createIdentityBoundCommandHttp} from '../../../../packages/core-web/src/operations/duo-postgres-http.mjs';
import {campusCommandHandlers} from './command-handlers.mjs';
// Candidate factory; not mounted or deployed.
export const createCampusIdentityHttp=options=>createIdentityBoundCommandHttp({...options,appId:'campus237',handlers:campusCommandHandlers});
