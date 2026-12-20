import { createEvent, saveExpense, addPayment } from './backend';
import { uuid } from './id';
import { PERSON_COLORS } from './theme';
import type { Expense, Participant } from './types';

/** Creates a local example trip so people can see how the app works */
export async function createDemoEvent() {
  const people: Participant[] = [
    { id: uuid(), name: 'Você', emoji: '😎', color: PERSON_COLORS[0], pix: 'voce@email.com', pixType: 'email' },
    { id: uuid(), name: 'Ana', emoji: '🦊', color: PERSON_COLORS[1], pix: '11987654321', pixType: 'phone' },
    { id: uuid(), name: 'Beto', emoji: '🐼', color: PERSON_COLORS[2] },
    { id: uuid(), name: 'Carol', emoji: '🦄', color: PERSON_COLORS[3] },
    { id: uuid(), name: 'Dani', emoji: '🐸', color: PERSON_COLORS[4] },
  ];
  const [me, ana, beto, carol, dani] = people;
  const event = await createEvent({ name: 'Praia em Ubatuba (exemplo)', emoji: '🏖️', participants: people }, { local: true });
  const day = (offset: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const all = people.map((p) => ({ participantId: p.id, weight: 1 }));
  const items: Omit<Expense, 'id'>[] = [
    { description: 'Casa no Airbnb', amount: 150000, paidBy: me.id, category: 'stay', date: day(3, 10), splitMode: 'equal', shares: all },
    { description: 'Mercado pro churrasco', amount: 48790, paidBy: ana.id, category: 'market', date: day(3, 16), splitMode: 'equal', shares: all },
    { description: 'Gasolina + pedágio', amount: 32000, paidBy: beto.id, category: 'transport', date: day(3, 8), splitMode: 'equal', shares: [me, beto, carol].map((p) => ({ participantId: p.id, weight: 1 })) },
    { description: 'Passeio de escuna', amount: 36000, paidBy: carol.id, category: 'fun', date: day(2, 11), splitMode: 'equal', shares: [me, ana, carol].map((p) => ({ participantId: p.id, weight: 1 })) },
    { description: 'Almoço no quiosque', amount: 27450, paidBy: me.id, category: 'food', date: day(2, 14), splitMode: 'equal', shares: all },
    { description: 'Caipirinhas 🍹', amount: 12000, paidBy: dani.id, category: 'drinks', date: day(1, 21), splitMode: 'weights', shares: [{ participantId: ana.id, weight: 2 }, { participantId: dani.id, weight: 1 }, { participantId: beto.id, weight: 1 }] },
    { description: 'Açaí', amount: 6400, paidBy: ana.id, category: 'food', date: day(0, 16), splitMode: 'equal', shares: [ana, dani].map((p) => ({ participantId: p.id, weight: 1 })) },
  ];
  for (const item of items) await saveExpense(event.code, { ...item, id: uuid() });
  await addPayment(event.code, { id: uuid(), from: dani.id, to: me.id, amount: 20000 });
  return { code: event.code, meId: me.id };
}
