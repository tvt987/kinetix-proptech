import type { Currency, Language } from '../types/proptech';
import type { CurrencyCode } from '../types/studioContract';

/** Institutional reference FX rates (VND per 1 foreign currency unit) */
export const VND_PER_USD = 25_400;
export const VND_PER_SGD = 18_950;
export const VND_PER_EUR = 27_450;

export const FX_RATES_VND: Record<CurrencyCode, number> = {
  VND: 1,
  USD: VND_PER_USD,
  SGD: VND_PER_SGD,
  EUR: VND_PER_EUR,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  VND: 'VNĐ',
  USD: '$',
  SGD: 'S$',
  EUR: '€',
};

export function convertVndToUsd(amountVnd: number): number {
  if (!Number.isFinite(amountVnd)) return 0;
  return amountVnd / VND_PER_USD;
}

export function convertUsdToVnd(amountUsd: number): number {
  if (!Number.isFinite(amountUsd)) return 0;
  return Math.round(amountUsd * VND_PER_USD);
}

export function convertVndToCurrency(amountVnd: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amountVnd)) return 0;
  return amountVnd / FX_RATES_VND[currency];
}

export function convertCurrencyToVnd(amount: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * FX_RATES_VND[currency]);
}

/**
 * Formats large property or monthly amounts cleanly in VND, USD, SGD, or EUR.
 * Preserves 100% legacy signature compatibility for `Currency` ('VND' | 'USD')
 * while supporting full institutional `CurrencyCode` ('VND' | 'USD' | 'SGD' | 'EUR').
 */
export function formatCurrency(
  amountVnd: number,
  currency: Currency | CurrencyCode,
  lang: Language = 'vi',
  options?: { compact?: boolean; signed?: boolean }
): string {
  const safeVnd = Number.isFinite(amountVnd) ? amountVnd : 0;
  const sign = safeVnd < 0 ? '-' : options?.signed && safeVnd > 0 ? '+' : '';
  const absVnd = Math.abs(safeVnd);

  if (currency !== 'VND') {
    const absFx = convertVndToCurrency(absVnd, currency);
    const sym = CURRENCY_SYMBOLS[currency];
    if (options?.compact) {
      if (absFx >= 1_000_000) {
        return `${sign}${sym}${(absFx / 1_000_000).toFixed(2)}M`;
      }
      if (absFx >= 10_000) {
        return `${sign}${sym}${Math.round(absFx / 1_000).toLocaleString('en-US')}K`;
      }
      if (absFx >= 1_000) {
        return `${sign}${sym}${(absFx / 1_000).toFixed(1)}K`;
      }
    }
    return `${sign}${sym}${Math.round(absFx).toLocaleString('en-US')}`;
  }

  // VND formatting
  if (options?.compact) {
    if (absVnd >= 1_000_000_000) {
      const billions = absVnd / 1_000_000_000;
      const formatted =
        billions >= 100
          ? billions.toFixed(1)
          : billions.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
      return lang === 'vi' ? `${sign}${formatted} tỷ` : `${sign}${formatted}B VND`;
    }
    if (absVnd >= 1_000_000) {
      const millions = absVnd / 1_000_000;
      const formatted =
        millions >= 100
          ? Math.round(millions).toString()
          : millions.toFixed(1).replace(/\.0$/, '');
      return lang === 'vi' ? `${sign}${formatted} tr` : `${sign}${formatted}M VND`;
    }
  }

  if (absVnd >= 1_000_000_000) {
    const billions = absVnd / 1_000_000_000;
    return lang === 'vi'
      ? `${sign}${billions.toFixed(2)} tỷ VNĐ`
      : `${sign}${billions.toFixed(2)}B VND`;
  }

  return `${sign}${Math.round(absVnd).toLocaleString('en-US')} ${lang === 'vi' ? 'VNĐ' : 'VND'}`;
}

export function formatPricePerSqm(
  priceVnd: number,
  areaSqm: number,
  currency: Currency | CurrencyCode,
  lang: Language = 'vi'
): string {
  if (areaSqm <= 0) return formatCurrency(0, currency, lang);
  const perSqmVnd = priceVnd / areaSqm;
  if (currency !== 'VND') {
    const sym = CURRENCY_SYMBOLS[currency];
    return `${sym}${Math.round(convertVndToCurrency(perSqmVnd, currency)).toLocaleString('en-US')}/m²`;
  }
  const millions = perSqmVnd / 1_000_000;
  return lang === 'vi' ? `${millions.toFixed(1)} tr/m²` : `${millions.toFixed(1)}M VND/m²`;
}
