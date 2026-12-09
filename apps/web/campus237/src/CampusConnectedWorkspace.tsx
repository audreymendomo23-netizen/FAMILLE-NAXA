import React,{useMemo} from 'react';
import {DuoConnectedWorkspace} from '../../../../packages/core-web/src/operations/DuoConnectedWorkspace';
import {createConnectedWorkspace} from '../../../../packages/core-web/src/operations/duo-connected-workspace.mjs';
type Options=Omit<Parameters<typeof createConnectedWorkspace>[0],'appId'>;
export function CampusConnectedWorkspace({options,lang='fr'}:{options:Options;lang?:'fr'|'en'}){
 const workspace=useMemo(()=>createConnectedWorkspace({...options,appId:'campus237'}),[options]);
 return <DuoConnectedWorkspace workspace={workspace} lang={lang}/>;
}
