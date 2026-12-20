import type { EventData, Expense, Participant } from './types';

/**
 * Splits an amount among weights, distributing leftover cents by largest remainder
 * so the parts always add up exactly to the total.
 */
export function splitByWeights(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || weights.length === 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const floors = raw.map((r) => Math.floor(r));
  let leftover = total - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .filter((o) => weights[o.i] > 0)
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (let k = 0; leftover > 0 && order.length > 0; k = (k + 1) % order.length) {
    floors[order[k].i] += 1;
    leftover -= 1;
  }
  return floors;
}

/** How much each participant owes for an expense (cents), keyed by participant id */
export function expenseOwed(expense: Expense): Record<string, number> {
  const result: Record<string, number> = {};
  const shares = expense.shares.filter((s) => s.participantId);
  if (expense.splitMode === 'amounts') {
    for (const s of shares) result[s.participantId] = (result[s.participantId] ?? 0) + (s.amount ?? 0);
    return result;
  }
  const weights = shares.map((s) => (expense.splitMode === 'weights' ? Math.max(0, s.weight ?? 1) : 1));
  const parts = splitByWeights(expense.amount, weights);
  shares.forEach((s, i) => {
    result[s.participantId] = (result[s.participantId] ?? 0) + parts[i];
  });
  return result;
}

export type PersonSummary = {
  participant: Participant;
  paid: number;
  owed: number;
  sent: number;
  received: number;
  /** positive = should receive money, negative = owes money */
  balance: number;
};

export function summarize(event: EventData): PersonSummary[] {
  const map = new Map<string, PersonSummary>();
  for (const p of event.participants) {
    map.set(p.id, { participant: p, paid: 0, owed: 0, sent: 0, received: 0, balance: 0 });
  }
  for (const e of event.expenses) {
    const payer = map.get(e.paidBy);
    if (payer) payer.paid += e.amount;
    const owed = expenseOwed(e);
    for (const [pid, value] of Object.entries(owed)) {
      const s = map.get(pid);
      if (s) s.owed += value;
    }
  }
  for (const pay of event.payments) {
    const from = map.get(pay.from);
    const to = map.get(pay.to);
    if (from) from.sent += pay.amount;
    if (to) to.received += pay.amount;
  }
  for (const s of map.values()) {
    s.balance = s.paid - s.owed + s.sent - s.received;
  }
  return Array.from(map.values());
}

export type Transfer = { from: string; to: string; amount: number };

/** Greedy settlement: biggest debtor pays biggest creditor. Produces few transfers. */
export function settle(summaries: PersonSummary[]): Transfer[] {
  const debtors = summaries
    .filter((s) => s.balance < -0)
    .map((s) => ({ id: s.participant.id, value: -s.balance }));
  const creditors = summaries
    .filter((s) => s.balance > 0)
    .map((s) => ({ id: s.participant.id, value: s.balance }));
  const transfers: Transfer[] = [];
  debtors.sort((a, b) => b.value - a.value);
  creditors.sort((a, b) => b.value - a.value);
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].value, creditors[j].value);
    if (amount > 0) transfers.push({ from: debtors[i].id, to: creditors[j].id, amount });
    debtors[i].value -= amount;
    creditors[j].value -= amount;
    if (debtors[i].value === 0) i++;
    if (creditors[j].value === 0) j++;
  }
  return transfers;
}

export function eventTotal(event: EventData): number {
  return event.expenses.reduce((acc, e) => acc + e.amount, 0);
}

/** Validates an expense before saving; returns an error message or null */
export function validateExpense(e: Expense): string | null {
  if (!e.description.trim()) return 'Dá um nome pro gasto 😉';
  if (!(e.amount > 0)) return 'Coloca o valor do gasto';
  if (!e.paidBy) return 'Quem pagou?';
  if (e.shares.length === 0) return 'Escolhe pelo menos uma pessoa pra dividir';
  if (e.splitMode === 'amounts') {
    const sum = e.shares.reduce((a, s) => a + (s.amount ?? 0), 0);
    if (sum !== e.amount) return 'A soma dos valores precisa bater com o total';
  }
  if (e.splitMode === 'weights' && e.shares.every((s) => (s.weight ?? 0) <= 0)) {
    return 'Os pesos precisam ser maiores que zero';
  }
  return null;
}
