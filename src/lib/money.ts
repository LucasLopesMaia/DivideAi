/** Formats cents as Brazilian Real: R$ 1.234,56 */
export function formatMoney(cents: number, opts: { sign?: boolean; symbol?: boolean } = {}): string {
  const { sign = false, symbol = true } = opts;
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100);
  const centavos = abs % 100;
  const reaisStr = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const body = `${reaisStr},${centavos.toString().padStart(2, '0')}`;
  const prefix = negative ? '-' : sign && cents > 0 ? '+' : '';
  return `${prefix}${symbol ? 'R$ ' : ''}${body}`;
}

/** Compact: R$ 1,2 mil */
export function formatMoneyShort(cents: number): string {
  const v = Math.abs(cents) / 100;
  if (v >= 1000) {
    const k = v / 1000;
    return `${cents < 0 ? '-' : ''}R$ ${k.toFixed(k >= 10 ? 0 : 1).replace('.', ',')} mil`;
  }
  return formatMoney(Math.round(cents / 100) * 100).replace(/,00$/, '');
}

/** Digits typed into a cents mask -> cents. "1234" -> 1234 (R$ 12,34) */
export function digitsToCents(text: string): number {
  const digits = text.replace(/\D/g, '').slice(0, 11);
  return digits ? parseInt(digits, 10) : 0;
}

/** Parses "12,50", "12.50", "1.234,56" into cents */
export function parseMoney(text: string): number {
  const clean = text.replace(/[^\d,.-]/g, '');
  if (!clean) return 0;
  let normalized = clean;
  if (clean.includes(',')) normalized = clean.replace(/\./g, '').replace(',', '.');
  const value = parseFloat(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}
