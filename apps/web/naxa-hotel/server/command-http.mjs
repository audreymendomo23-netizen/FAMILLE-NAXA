import {createCommandHttp} from '../../../../packages/core-web/src/operations/duo-command-http.mjs';
import {executeCommand} from '../../../../packages/core-web/src/operations/duo-command-executor.mjs';
import {hotelCommandHandlers} from './command-handlers.mjs';
// Host must inject authoritative authentication and repository; no automatic production route.
export const createHotelCommandHttp=({authenticate,repository,clock})=>createCommandHttp({appId:'naxa-hotel',authenticate,repository,clock,execute:executeCommand,handlers:hotelCommandHandlers});
