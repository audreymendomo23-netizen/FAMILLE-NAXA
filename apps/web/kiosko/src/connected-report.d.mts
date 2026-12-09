import type {Scope,Invoke} from './connected-contracts';
export function connectedJournalRows(scope:Scope,invoke:Invoke,now?:Date):Promise<string[][]>;
export function exportConnectedJournal(scope:Scope,invoke:Invoke,format:string):Promise<unknown>;
export function journalBytes(rows:string[][],format:string):Uint8Array;
