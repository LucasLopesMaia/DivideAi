import type { EventData, Expense, NewEventInput, Participant, Payment } from './types';
import { getLocalEvent, getServerOverride, saveLocalEvent, type ServerConfig } from './storage';
import { randomCode, uuid } from './id';

/**
 * Two storage modes share the same API:
 *  - cloud: Supabase (Postgres) through RPC functions protected by the event code
 *  - local: AsyncStorage on this phone only (used when no server is configured, and for the demo)
 */

// The publishable key is meant to be public: tables are locked and all access goes
// through RPC functions that require the event code (see supabase/schema.sql).
const DEFAULT_SUPABASE_URL = 'https://toqnzwzenqshbmkhhypb.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_XzVfUQUQTAiaqsuycz64jQ_M39IrYJ4';

const BUILT_IN: ServerConfig = {
  url: process.env.EXPO_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL,
  key: process.env.EXPO_PUBLIC_SUPABASE_KEY || DEFAULT_SUPABASE_KEY,
};

let cachedConfig: ServerConfig | null | undefined;

export async function getServerConfig(): Promise<ServerConfig | null> {
  if (cachedConfig !== undefined) return cachedConfig;
  const override = await getServerOverride();
  const cfg = override?.url && override?.key ? override : BUILT_IN.url && BUILT_IN.key ? BUILT_IN : null;
  cachedConfig = cfg;
  return cfg;
}

export function resetServerConfigCache() {
  cachedConfig = undefined;
}

export const hasBuiltInServer = () => Boolean(BUILT_IN.url && BUILT_IN.key);

export class BackendError extends Error {}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const cfg = await getServerConfig();
  if (!cfg) throw new BackendError('Servidor não configurado');
  let res: Response;
  try {
    res = await fetch(`${cfg.url.replace(/\/+$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
  } catch {
    throw new BackendError('Sem conexão com a internet 📡');
  }
  const text = await res.text();
  if (!res.ok) {
    let message = text;
    try {
      message = JSON.parse(text).message ?? text;
    } catch {}
    throw new BackendError(friendlyError(message));
  }
  return (text ? JSON.parse(text) : null) as T;
}

function friendlyError(message: string): string {
  if (/event_not_found/.test(message)) return 'Evento não encontrado. Confere o código?';
  if (/participant_in_use/.test(message)) return 'Essa pessoa tem gastos ou pagamentos lançados';
  if (/Could not find the function/i.test(message)) return 'O servidor ainda não foi preparado (rode o script SQL)';
  return message || 'Algo deu errado no servidor';
}

function sortEvent(data: EventData): EventData {
  return {
    ...data,
    expenses: [...data.expenses].sort(
      (a, b) =>
        Date.parse(b.date) - Date.parse(a.date) ||
        Date.parse(b.createdAt ?? '0') - Date.parse(a.createdAt ?? '0'),
    ),
  };
}

/* ---------------- local mode ---------------- */

async function mutateLocal(code: string, fn: (e: EventData) => EventData): Promise<boolean> {
  const current = await getLocalEvent(code);
  if (!current) return false;
  await saveLocalEvent(sortEvent(fn(current)));
  return true;
}

export async function isLocalEvent(code: string) {
  return (await getLocalEvent(code)) !== null;
}

/* ---------------- public API ---------------- */

export async function createEvent(input: NewEventInput, opts: { local?: boolean } = {}): Promise<EventData> {
  const cfg = await getServerConfig();
  if (opts.local || !cfg) {
    const data: EventData = {
      id: uuid(),
      code: `L${randomCode(5)}`,
      name: input.name,
      emoji: input.emoji,
      currency: 'BRL',
      createdAt: new Date().toISOString(),
      participants: input.participants,
      expenses: [],
      payments: [],
    };
    await saveLocalEvent(data);
    return data;
  }
  const code = await rpc<string>('create_event', {
    p_name: input.name,
    p_emoji: input.emoji,
    p_currency: 'BRL',
    p_participants: input.participants,
  });
  const data = await getEvent(code);
  if (!data) throw new BackendError('Não consegui abrir o evento criado');
  return data;
}

export async function getEvent(code: string): Promise<EventData | null> {
  const local = await getLocalEvent(code);
  if (local) return sortEvent(local);
  const data = await rpc<EventData | null>('get_event', { p_code: code });
  return data ? sortEvent(data) : null;
}

export async function updateEvent(code: string, patch: { name: string; emoji: string }) {
  if (await mutateLocal(code, (e) => ({ ...e, ...patch }))) return;
  await rpc('update_event', { p_code: code, p_name: patch.name, p_emoji: patch.emoji });
}

export async function saveParticipant(code: string, p: Participant) {
  const done = await mutateLocal(code, (e) => {
    const exists = e.participants.some((x) => x.id === p.id);
    return {
      ...e,
      participants: exists ? e.participants.map((x) => (x.id === p.id ? p : x)) : [...e.participants, p],
    };
  });
  if (done) return;
  await rpc('upsert_participant', { p_code: code, p: p });
}

export async function deleteParticipant(code: string, id: string) {
  const local = await getLocalEvent(code);
  if (local) {
    const used =
      local.expenses.some((x) => x.paidBy === id || x.shares.some((s) => s.participantId === id)) ||
      local.payments.some((x) => x.from === id || x.to === id);
    if (used) throw new BackendError('Essa pessoa tem gastos ou pagamentos lançados');
    await saveLocalEvent({ ...local, participants: local.participants.filter((x) => x.id !== id) });
    return;
  }
  await rpc('delete_participant', { p_code: code, p_id: id });
}

export async function saveExpense(code: string, expense: Expense) {
  const done = await mutateLocal(code, (e) => {
    const stamped = { ...expense, createdAt: expense.createdAt ?? new Date().toISOString() };
    const exists = e.expenses.some((x) => x.id === expense.id);
    return {
      ...e,
      expenses: exists ? e.expenses.map((x) => (x.id === expense.id ? stamped : x)) : [stamped, ...e.expenses],
    };
  });
  if (done) return;
  await rpc('upsert_expense', { p_code: code, e: expense });
}

export async function deleteExpense(code: string, id: string) {
  if (await mutateLocal(code, (e) => ({ ...e, expenses: e.expenses.filter((x) => x.id !== id) }))) return;
  await rpc('delete_expense', { p_code: code, p_id: id });
}

export async function addPayment(code: string, payment: Payment) {
  const done = await mutateLocal(code, (e) => ({
    ...e,
    payments: [...e.payments, { ...payment, createdAt: new Date().toISOString() }],
  }));
  if (done) return;
  await rpc('add_payment', { p_code: code, p: payment });
}

export async function deletePayment(code: string, id: string) {
  if (await mutateLocal(code, (e) => ({ ...e, payments: e.payments.filter((x) => x.id !== id) }))) return;
  await rpc('delete_payment', { p_code: code, p_id: id });
}

/** Checks that a server URL/key works and the SQL script was installed */
export async function testServer(cfg: ServerConfig): Promise<string | null> {
  try {
    const res = await fetch(`${cfg.url.replace(/\/+$/, '')}/rest/v1/rpc/get_event`, {
      method: 'POST',
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: 'TESTE0' }),
    });
    if (res.ok) return null;
    const text = await res.text();
    return friendlyError(text);
  } catch {
    return 'Não consegui conectar nesse endereço';
  }
}
