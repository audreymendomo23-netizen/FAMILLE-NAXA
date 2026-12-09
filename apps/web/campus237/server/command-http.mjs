import {createCommandHttp} from '../../../../packages/core-web/src/operations/duo-command-http.mjs';
import {executeCommand} from '../../../../packages/core-web/src/operations/duo-command-executor.mjs';
import {campusCommandHandlers} from './command-handlers.mjs';
// Host must inject authoritative authentication and repository; no automatic production route.
export const createCampusCommandHttp=({authenticate,repository,clock})=>createCommandHttp({appId:'campus237',authenticate,repository,clock,execute:executeCommand,handlers:campusCommandHandlers});
