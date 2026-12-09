import type {ConnectedWorkspace} from './duo-connected-workspace.mjs';
export interface BrowserSession {appId:string;organizationId:string;userId:string;deviceId:string;siteIds:string[];permissions:string[];expiresAt:number}
export interface BrowserHost {refresh():Promise<{session:BrowserSession;offline:boolean}>;workspace(siteId:string):ConnectedWorkspace;close():void}
export function openBrowserHost(options:{appId:'naxa-hotel'|'campus237';indexedDB:IDBFactory;origin:string}):Promise<BrowserHost>;
