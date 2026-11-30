// Operator-configured LOYABLE integration runner. No external traffic before explicit configuration.
import {createNaxaTransport,dispatchExternal} from "./naxa-transport.mjs";
import {dispatchMission} from "./delivery-worker.mjs";
export function integrationCycle({rpc,support,services}){
 const s=support?.url&&support?.secret?createNaxaTransport(support):null;
 const n=services?.url&&services?.secret?createNaxaTransport(services):null;
 return async()=>({support:await dispatchExternal({rpc,destination:"naxa_support",transport:s}),missions:await dispatchMission({rpc,transport:n}),messages:await dispatchExternal({rpc,destination:"naxa_services",transport:n})});
}
