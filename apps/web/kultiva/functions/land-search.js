import {handleLandSearch} from '../../../kultiva/backend-candidate/loyable-land-gateway.mjs';
export function onRequest({request,env}){return handleLandSearch(request,env);}
