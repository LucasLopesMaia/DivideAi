import { Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';

const SHARE_BASE = (process.env.EXPO_PUBLIC_SHARE_BASE_URL ?? '').replace(/\/+$/, '');

/** Web link (GitHub Pages) that opens the app, or the app deep link when no page is configured */
export function inviteLink(code: string): string {
  if (SHARE_BASE) return `${SHARE_BASE}/?c=${encodeURIComponent(code)}`;
  return `divideai://join/${code}`;
}

export function appDownloadLink(): string | null {
  return SHARE_BASE ? `${SHARE_BASE}/` : null;
}

export async function shareInvite(code: string, name: string, emoji: string) {
  const link = inviteLink(code);
  const message =
    `${emoji} Bora dividir os gastos de "${name}" no DivideAí!\n\n` +
    `👉 Entra pelo link: ${link}\n` +
    `ou usa o código: *${code}*`;
  try {
    await Share.share({ message, title: `DivideAí — ${name}` });
  } catch {
    await Clipboard.setStringAsync(message);
  }
}

export async function copy(text: string) {
  await Clipboard.setStringAsync(text);
}
