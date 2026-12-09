import type {Scope,Invoke,TreasuryCommand,TreasurySnapshot,Receipt,Billing,Budget} from './connected-contracts';
export function createWorkspaceBridge(scope:Scope,invoke:Invoke):Readonly<{treasury():Promise<TreasurySnapshot>;post(command:TreasuryCommand):Promise<Receipt>;subscription():Promise<Billing>;budget(month:string):Promise<Budget>}>;
