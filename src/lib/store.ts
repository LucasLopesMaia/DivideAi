import { useCallback, useEffect, useSyncExternalStore } from 'react';
import * as backend from './backend';
import { getMyEvents, getSnapshot, saveSnapshot, upsertMyEvent } from './storage';
import type { EventData, MyEvent } from './types';

type EventState = {
  data: EventData | null;
  loading: boolean;
  error: string | null;
  /** true when showing the cached copy because the server could not be reached */
  offline: boolean;
  meId: string | null;
  /** event only exists on this phone */
  local: boolean;
};

const states = new Map<string, EventState>();
const listeners = new Map<string, Set<() => void>>();
const inflight = new Map<string, Promise<void>>();

const EMPTY: EventState = { data: null, loading: true, error: null, offline: false, meId: null, local: false };

function getState(code: string): EventState {
  return states.get(code) ?? EMPTY;
}

function setState(code: string, patch: Partial<EventState>) {
  states.set(code, { ...getState(code), ...patch });
  listeners.get(code)?.forEach((l) => l());
}

function subscribe(code: string, fn: () => void) {
  if (!listeners.has(code)) listeners.set(code, new Set());
  listeners.get(code)!.add(fn);
  return () => listeners.get(code)?.delete(fn);
}

export async function loadEvent(code: string): Promise<void> {
  if (inflight.has(code)) return inflight.get(code);
  const job = (async () => {
    const current = getState(code);
    if (!current.data) {
      const [snapshot, mine] = await Promise.all([getSnapshot(code), getMyEvents()]);
      const me = mine.find((m) => m.code === code)?.meId ?? null;
      setState(code, { data: snapshot ?? current.data, meId: me, loading: !snapshot });
    }
    try {
      const local = await backend.isLocalEvent(code);
      if (local !== getState(code).local) setState(code, { local });
      const data = await backend.getEvent(code);
      if (!data) {
        setState(code, { loading: false, error: 'Evento não encontrado', offline: false });
        return;
      }
      setState(code, { data, loading: false, error: null, offline: false });
      saveSnapshot(data);
      upsertMyEvent({ code, name: data.name, emoji: data.emoji });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Erro ao carregar';
      setState(code, { loading: false, error: getState(code).data ? null : message, offline: true });
    }
  })();
  inflight.set(code, job);
  try {
    await job;
  } finally {
    inflight.delete(code);
  }
}

export function useEvent(code: string | undefined) {
  const key = code ?? '';
  const state = useSyncExternalStore(
    useCallback((fn: () => void) => subscribe(key, fn), [key]),
    () => getState(key),
  );
  useEffect(() => {
    if (key) loadEvent(key);
  }, [key]);
  const refresh = useCallback(() => loadEvent(key), [key]);
  return { ...state, refresh };
}

/** Runs a mutation, then reloads the event so every screen sees the change */
export async function mutate(code: string, fn: () => Promise<unknown>) {
  await fn();
  await loadEvent(code);
}

export async function setMe(code: string, meId: string | null) {
  setState(code, { meId });
  await upsertMyEvent({ code, meId, lastOpened: Date.now() });
}

export function primeEvent(data: EventData, meId: string | null) {
  setState(data.code, { data, loading: false, error: null, offline: false, meId });
  saveSnapshot(data);
}

/* ---- my events list ---- */

let myEvents: MyEvent[] = [];
const myListeners = new Set<() => void>();

export async function reloadMyEvents() {
  myEvents = await getMyEvents();
  myListeners.forEach((l) => l());
}

export function useMyEvents() {
  const list = useSyncExternalStore(
    useCallback((fn: () => void) => {
      myListeners.add(fn);
      return () => {
        myListeners.delete(fn);
      };
    }, []),
    () => myEvents,
  );
  useEffect(() => {
    reloadMyEvents();
  }, []);
  return list;
}

export function getCachedEvent(code: string) {
  return states.get(code)?.data ?? null;
}
