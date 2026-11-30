import {resolveScopedScan} from "./recovery-guards.mjs";
// NAXA SERVICES SKU normalization; server scope, quantity and idempotence still authoritative.
type ScanLot={id:string;lot_label:string;ingredient_id:string};
type ScanIngredient={id:string;sku?:string};
export function resolveInventoryScan(raw:string,lots:ScanLot[],ingredients:ScanIngredient[]):string|null {
 return resolveScopedScan(raw,lots,ingredients);
}
