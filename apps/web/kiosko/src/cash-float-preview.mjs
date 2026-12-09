// K3 candidate: principal only, not a ledger or a booking operation. Fees, commissions and supply require separate rules.
export function previewCashFloat(balance, operation) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  if (!balance || !operation || !valid(balance.cash) || !valid(balance.float) || !valid(operation.amount) || operation.amount === 0 || !['deposit','withdrawal'].includes(operation.kind)) return {status:'invalid'};
  const sign = operation.kind === 'deposit' ? 1 : -1;
  const cash = balance.cash + sign * operation.amount;
  const float = balance.float - sign * operation.amount;
  if (cash < 0 || float < 0) return {status:'insufficient'};
  if (!valid(cash) || !valid(float)) return {status:'invalid'};
  return {status:'preview',cash,float};
}
