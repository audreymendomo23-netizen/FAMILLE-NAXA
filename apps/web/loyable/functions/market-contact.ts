import {handleMarketContact} from "../src/market-contact-server.mjs";
export function onRequest(context:{request:Request;env:Record<string,string>}){return handleMarketContact(context.request,context.env)}
