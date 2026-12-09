import type {Scope,TreasuryCommand,Receipt,Args,Invoke} from './connected-contracts';
export function treasuryCommand(scope:Scope,command:TreasuryCommand):Args;
export function validateTreasuryReceipt(scope:Scope,args:Args,receipt:unknown):Receipt;
export function submitTreasury(scope:Scope,command:TreasuryCommand,invoke:Invoke):Promise<Receipt>;

export const varianceReasons:readonly string[];
export function treasuryOperation(args:Args):'close_with_reason'|'post_manual';
