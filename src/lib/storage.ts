import AsyncStorage from '@react-native-async-storage/async-storage';
import type { EventData, MyEvent } from './types';

const MY_EVENTS = 'divideai:myEvents';
const SERVER = 'divideai:server';
const snapshotKey = (code: string) => `divideai:snapshot:${code}`;
const localEventKey = (code: string) => `divideai:local:${code}`;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: the app keeps working from memory
  }
}

export async function getMyEvents(): Promise<MyEvent[]> {
  const list = await readJson<MyEvent[]>(MY_EVENTS, []);
  return list.sort((a, b) => b.lastOpened - a.lastOpened);
}

export async function upsertMyEvent(entry: Partial<MyEvent> & { code: string }) {
  const list = await readJson<MyEvent[]>(MY_EVENTS, []);
  const idx = list.findIndex((e) => e.code === entry.code);
  if (idx >= 0) list[idx] = { ...list[idx], ...entry };
  else
    list.push({
      name: '',
      emoji: '🎉',
      lastOpened: Date.now(),
      ...entry,
    } as MyEvent);
  await writeJson(MY_EVENTS, list);
}

export async function removeMyEvent(code: string) {
  const list = await readJson<MyEvent[]>(MY_EVENTS, []);
  await writeJson(
    MY_EVENTS,
    list.filter((e) => e.code !== code),
  );
  await AsyncStorage.removeItem(snapshotKey(code)).catch(() => {});
}

export const getSnapshot = (code: string) => readJson<EventData | null>(snapshotKey(code), null);
export const saveSnapshot = (data: EventData) => writeJson(snapshotKey(data.code), data);

export const getLocalEvent = (code: string) => readJson<EventData | null>(localEventKey(code), null);
export const saveLocalEvent = (data: EventData) => writeJson(localEventKey(data.code), data);
export const deleteLocalEvent = (code: string) => AsyncStorage.removeItem(localEventKey(code)).catch(() => {});

export type ServerConfig = { url: string; key: string };
export const getServerOverride = () => readJson<ServerConfig | null>(SERVER, null);
export const saveServerOverride = (cfg: ServerConfig | null) =>
  cfg ? writeJson(SERVER, cfg) : AsyncStorage.removeItem(SERVER).catch(() => {});
