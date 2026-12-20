import type { PixType } from './types';

export const PIX_TYPES: { type: PixType; label: string; placeholder: string }[] = [
  { type: 'phone', label: 'Celular', placeholder: '(11) 98765-4321' },
  { type: 'cpf', label: 'CPF', placeholder: '123.456.789-00' },
  { type: 'email', label: 'E-mail', placeholder: 'voce@email.com' },
  { type: 'random', label: 'Aleatória', placeholder: 'abcd1234-...' },
  { type: 'cnpj', label: 'CNPJ', placeholder: '12.345.678/0001-00' },
];

/** Guesses the key type from what was typed (user can still change it) */
export function guessPixType(key: string): PixType | null {
  const k = key.trim();
  if (!k) return null;
  if (k.includes('@')) return 'email';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return 'random';
  if (k.startsWith('+')) return 'phone';
  const digits = k.replace(/\D/g, '');
  if (/[()]/.test(k) || /^\d{2}9\d{8}$/.test(digits)) return 'phone';
  if (digits.length === 14) return 'cnpj';
  if (digits.length === 11) return 'cpf';
  return null;
}

/** Normalizes a key to the format the Pix network expects */
export function normalizePixKey(key: string, type?: PixType | null): string {
  const k = key.trim();
  const t = type ?? guessPixType(k);
  switch (t) {
    case 'cpf':
    case 'cnpj':
      return k.replace(/\D/g, '');
    case 'phone': {
      const digits = k.replace(/\D/g, '');
      if (k.startsWith('+')) return `+${digits}`;
      return digits.startsWith('55') && digits.length >= 12 ? `+${digits}` : `+55${digits}`;
    }
    case 'email':
      return k.toLowerCase();
    default:
      return k;
  }
}

function field(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

function sanitize(text: string, max: number): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, max) || 'PIX';
}

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Builds a static Pix "copia e cola" (BR Code) payload with the amount already filled in.
 * Any Brazilian bank app can paste it or read it as a QR code.
 */
export function buildPixPayload(opts: {
  key: string;
  keyType?: PixType | null;
  name: string;
  amountCents?: number;
  city?: string;
  message?: string;
}): string {
  const key = normalizePixKey(opts.key, opts.keyType);
  let account = field('00', 'br.gov.bcb.pix') + field('01', key);
  if (opts.message) account += field('02', sanitize(opts.message, 40));
  let payload =
    field('00', '01') +
    field('26', account) +
    field('52', '0000') +
    field('53', '986');
  if (opts.amountCents && opts.amountCents > 0) {
    payload += field('54', (opts.amountCents / 100).toFixed(2));
  }
  payload +=
    field('58', 'BR') +
    field('59', sanitize(opts.name, 25)) +
    field('60', sanitize(opts.city ?? 'BRASIL', 15)) +
    field('62', field('05', '***'));
  payload += '6304';
  return payload + crc16(payload);
}
