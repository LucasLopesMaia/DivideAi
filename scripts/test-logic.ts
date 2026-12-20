// Quick sanity tests for money math and Pix codes: npm test
import assert from 'node:assert/strict';
import { splitByWeights, summarize, settle, expenseOwed } from '../src/lib/split.ts';
import { crc16, buildPixPayload, normalizePixKey, guessPixType } from '../src/lib/pix.ts';
import { formatMoney, digitsToCents } from '../src/lib/money.ts';
import { guessCategory } from '../src/lib/categories.ts';

// splits always add up
for (let t = 0; t < 2000; t++) {
  const total = Math.floor(Math.random() * 1_000_000) + 1;
  const n = 1 + Math.floor(Math.random() * 9);
  const w = Array.from({ length: n }, () => Math.floor(Math.random() * 4));
  if (w.every((x) => x === 0)) w[0] = 1;
  const parts = splitByWeights(total, w);
  assert.equal(parts.reduce((a, b) => a + b, 0), total);
  w.forEach((x, i) => x === 0 && assert.equal(parts[i], 0));
}
assert.deepEqual(splitByWeights(1000, [1, 1, 1]), [334, 333, 333]);

// scenario: 5 friends, only 3 went out and 1 paid
const P = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id, color: '', emoji: '' }));
const ev = {
  id: 'x', code: 'X', name: 'x', emoji: '', currency: 'BRL', participants: P,
  expenses: [
    { id: '1', description: 'casa', amount: 100000, paidBy: 'a', category: 'stay', date: '', splitMode: 'equal' as const, shares: P.map((p) => ({ participantId: p.id })) },
    { id: '2', description: 'jantar', amount: 9000, paidBy: 'b', category: 'food', date: '', splitMode: 'equal' as const, shares: ['a', 'b', 'c'].map((id) => ({ participantId: id })) },
    { id: '3', description: 'presente', amount: 5000, paidBy: 'c', category: 'other', date: '', splitMode: 'equal' as const, shares: [{ participantId: 'c' }] },
    { id: '4', description: 'drinks', amount: 6000, paidBy: 'd', category: 'drinks', date: '', splitMode: 'weights' as const, shares: [{ participantId: 'd', weight: 2 }, { participantId: 'e', weight: 1 }] },
    { id: '5', description: 'uber', amount: 3000, paidBy: 'e', category: 'transport', date: '', splitMode: 'amounts' as const, shares: [{ participantId: 'a', amount: 1000 }, { participantId: 'e', amount: 2000 }] },
  ],
  payments: [{ id: 'p', from: 'd', to: 'a', amount: 10000 }],
};
assert.deepEqual(expenseOwed(ev.expenses[1]), { a: 3000, b: 3000, c: 3000 });
assert.deepEqual(expenseOwed(ev.expenses[3]), { d: 4000, e: 2000 });
const s = summarize(ev);
assert.equal(s.reduce((a, x) => a + x.balance, 0), 0);
const byId = Object.fromEntries(s.map((x) => [x.participant.id, x.balance]));
assert.equal(byId.c, -23000); // 20000 house + 3000 dinner; gift was individual
assert.equal(byId.e, -21000); // 20000 + 2000 drinks - (3000 paid - 2000 own uber)
const tr = settle(s);
const after = { ...byId };
for (const t of tr) { after[t.from] += t.amount; after[t.to] -= t.amount; }
Object.values(after).forEach((v) => assert.equal(v, 0));
assert.ok(tr.length <= P.length - 1);

// Pix CRC against the Banco Central example
const sample = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
assert.equal(crc16(sample), '1D3D');
const pix = buildPixPayload({ key: '(11) 98765-4321', name: 'João Ação', amountCents: 8550 });
assert.ok(pix.includes('0114+5511987654321'), pix);
assert.ok(pix.includes('540585.50'), pix);
assert.ok(pix.includes('5909JOAO ACAO'), pix);
assert.equal(crc16(pix.slice(0, -4)), pix.slice(-4));
assert.equal(normalizePixKey('123.456.789-00'), '12345678900');
assert.equal(guessPixType('Ana@Mail.com'), 'email');
assert.equal(normalizePixKey('+55 11 98765-4321'), '+5511987654321');

assert.equal(formatMoney(123456), 'R$ 1.234,56');
assert.equal(formatMoney(-5), '-R$ 0,05');
assert.equal(digitsToCents('R$ 12,34'), 1234);
assert.equal(guessCategory('Uber pro centro'), 'transport');
assert.equal(guessCategory('Almoço no quiosque'), 'food');
assert.equal(guessCategory('cervejas'), 'drinks');
console.log('✅ all logic tests passed; transfers:', tr);
