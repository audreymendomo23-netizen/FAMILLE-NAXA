// Join-only response; never persist the bearer or provider token.
export type MediaGrant={url:string;token:string;expires_in:number};
export function readMediaGrant(value:unknown):MediaGrant{
 if(!value||typeof value!=="object")throw Error("INVALID_MEDIA_GRANT");
 const g=value as Record<string,unknown>;
 if(typeof g.url!=="string"||typeof g.token!=="string"||g.token.length>8192||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(g.token)||g.expires_in!==90)throw Error("INVALID_MEDIA_GRANT");
 const u=new URL(g.url);
 if(u.protocol!=="wss:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("INVALID_MEDIA_URL");
 return {url:u.origin,token:g.token,expires_in:90};
}

// A previously issued join grant must not outlive a known permission reduction.
export type MediaPermissions={micAllowed:boolean;screenAllowed:boolean};
export function mediaPermissionsReduced(previous:MediaPermissions,current:MediaPermissions):boolean{
 return (previous.micAllowed&&!current.micAllowed)||(previous.screenAllowed&&!current.screenAllowed);
}
