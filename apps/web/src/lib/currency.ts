import {
  CurrencyRoundingRule,
  getCurrencyMetadata,
  KNOWN_CURRENCIES,
} from "@calcart/types";

export interface ConvertMinorUnitsOptions {
  amountMinor: number;
  exchangeRate: number;
  baseDecimals?: number;
  targetDecimals?: number;
  roundingRule?: CurrencyRoundingRule;
}

/**
 * Converts integer minor units from base currency to presentment currency.
 * Always returns integer minor units in the target currency.
 */
export function convertMinorUnits({
  amountMinor,
  exchangeRate,
  baseDecimals = 2,
  targetDecimals = 2,
  roundingRule = "NONE",
}: ConvertMinorUnitsOptions): number {
  if (amountMinor === 0 || exchangeRate <= 0) {
    return 0;
  }

  // 1. Calculate major units in base currency
  const baseMajor = amountMinor / Math.pow(10, baseDecimals);

  // 2. Convert to target currency major units
  const targetMajor = baseMajor * exchangeRate;

  // 3. Apply rounding rule
  if (roundingRule === "INTEGER") {
    const whole = Math.round(targetMajor);
    return Math.round(whole * Math.pow(10, targetDecimals));
  }

  if (roundingRule === "NINETY_NINE" && targetDecimals >= 2) {
    const floor = Math.floor(targetMajor);
    if (floor >= 1) {
      // .99 charm pricing: e.g. 19.99 => 1999 cents
      return floor * Math.pow(10, targetDecimals) + 99;
    }
  }

  // Default "NONE": standard rounding to target minor units
  return Math.round(targetMajor * Math.pow(10, targetDecimals));
}

export interface FormatCurrencyOptions {
  locale?: string;
  showCode?: boolean;
}

/**
 * Formats minor units into localized currency string (e.g., $19.99, ₹1,499.00, ¥2,500).
 */
export function formatCurrency(
  amountMinor: number,
  currencyCode: string = "INR",
  options: FormatCurrencyOptions = {}
): string {
  const meta = getCurrencyMetadata(currencyCode);
  const decimals = meta.decimals;
  const major = amountMinor / Math.pow(10, decimals);
  const locale = options.locale || "en-US";

  try {
    const formatted = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major);

    if (options.showCode) {
      return `${formatted} ${meta.code}`;
    }
    return formatted;
  } catch {
    // Fallback if browser/node environment doesn't recognize the currency code
    const sign = meta.symbol || meta.code;
    const fixed = major.toFixed(decimals);
    return `${sign}${fixed}`;
  }
}

export interface PriceFilterPreset {
  label: string;
  min: string;
  max: string;
}

const DEFAULT_FILTER_BREAKPOINTS: Record<string, [number, number, number]> = {
  INR: [500, 1000, 2500],
  PKR: [500, 1000, 2500],
  BDT: [500, 1000, 2500],
  KES: [500, 1000, 2500],
  JPY: [2500, 5000, 10000],
  KRW: [25000, 50000, 100000],
  VND: [250000, 500000, 1000000],
  IDR: [250000, 500000, 1000000],
  AED: [100, 250, 500],
  SAR: [100, 250, 500],
  QAR: [100, 250, 500],
  HKD: [100, 250, 500],
  CNY: [100, 250, 500],
  MYR: [100, 250, 500],
  THB: [250, 500, 1000],
  TRY: [250, 500, 1000],
  MXN: [250, 500, 1000],
  ZAR: [250, 500, 1000],
  PLN: [100, 200, 400],
  BRL: [100, 250, 500],
  CZK: [500, 1000, 2500],
  HUF: [5000, 10000, 25000],
};

/**
 * Resolves an ISO 4217 currency code to its narrow display symbol (e.g. $, ₹, €, £, ¥).
 */
export function getCurrencySymbol(currencyCode: string = "USD"): string {
  const code = (currencyCode || "USD").trim().toUpperCase() || "USD";
  const meta = getCurrencyMetadata(code);
  if (meta.symbol && meta.symbol !== code) {
    return meta.symbol;
  }

  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    const symbolPart = parts.find((part) => part.type === "currency")?.value;
    if (symbolPart) {
      return symbolPart;
    }
  } catch {
    // Fall back to currency metadata symbol or code
  }

  return meta.symbol || code;
}

/**
 * Converts a major-unit string input (e.g. "25" or "499.50") to integer minor units
 * using the target currency's decimal precision.
 */
export function majorToMinorUnits(
  rawValue: string,
  currencyCode: string = "USD",
): number | undefined {
  const trimmed = rawValue.trim();
  if (!trimmed) return undefined;
  const parsed = Number.parseFloat(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  const { decimals } = getCurrencyMetadata(currencyCode);
  return Math.round(parsed * Math.pow(10, decimals));
}

/**
 * Formats a major-unit filter boundary cleanly with the store's currency symbol,
 * omitting redundant fractional zeros on whole numbers (e.g. ₹1,000, $25, £50).
 */
export function formatFilterCurrencyAmount(
  amountMajor: number,
  currencyCode: string = "USD",
): string {
  const code = (currencyCode || "USD").trim().toUpperCase() || "USD";
  const symbol = getCurrencySymbol(code);
  const { decimals } = getCurrencyMetadata(code);
  const isWhole = Number.isInteger(amountMajor) || decimals === 0;
  const formattedNumber = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: isWhole ? 0 : decimals,
    maximumFractionDigits: isWhole ? 0 : decimals,
  }).format(amountMajor);

  // Prefix code-like symbols with a space for legibility (e.g. "CHF 25" vs "₹500")
  const separator = /^[A-Z]{2,}$/.test(symbol) ? " " : "";
  return `${symbol}${separator}${formattedNumber}`;
}

/**
 * Formats a user-entered price filter bound (major units) with the store currency symbol
 * for active filter chips and summary pills.
 */
export function formatFilterPriceBound(
  rawValue: string | undefined,
  currencyCode: string = "USD",
): string {
  const code = (currencyCode || "USD").trim().toUpperCase() || "USD";
  const symbol = getCurrencySymbol(code);
  const separator = /^[A-Z]{2,}$/.test(symbol) ? " " : "";
  const trimmed = (rawValue || "").trim();
  const parsed = Number.parseFloat(trimmed);
  if (trimmed && Number.isFinite(parsed)) {
    return `${symbol}${separator}${new Intl.NumberFormat("en-US", {
      maximumFractionDigits: getCurrencyMetadata(code).decimals,
    }).format(parsed)}`;
  }
  return `${symbol}${separator}${trimmed || "0"}`;
}

function snapNiceNumber(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / Math.pow(10, exponent);
  let niceFraction: number;
  if (fraction <= 1.2) niceFraction = 1;
  else if (fraction <= 2.2) niceFraction = 2;
  else if (fraction <= 3.5) niceFraction = 2.5;
  else if (fraction <= 6.5) niceFraction = 5;
  else niceFraction = 10;

  const result = niceFraction * Math.pow(10, exponent);
  return result >= 1 ? Math.round(result) : Math.round(result * 100) / 100;
}

/**
 * Builds currency-aware price range presets in the store's default currency.
 * Adapts automatically when the store's catalog price range sits outside standard defaults.
 */
export function getPriceFilterPresets(
  currencyCode: string = "USD",
  priceRangeMinor?: { min: number; max: number } | null,
): PriceFilterPreset[] {
  const code = (currencyCode || "USD").trim().toUpperCase() || "USD";
  const { decimals } = getCurrencyMetadata(code);
  let breakpoints: number[] = [...(DEFAULT_FILTER_BREAKPOINTS[code] ?? [25, 50, 100])];

  if (priceRangeMinor && priceRangeMinor.max > 0) {
    const divisor = Math.pow(10, decimals);
    const minMajor = Math.max(0, priceRangeMinor.min) / divisor;
    const maxMajor = priceRangeMinor.max / divisor;
    const [b1, , b3] = breakpoints as [number, number, number];

    if (maxMajor < b1 || minMajor >= b3) {
      const low = minMajor > 0 && minMajor < maxMajor * 0.8 ? minMajor : 0;
      const span = maxMajor - low;
      if (span > 0) {
        const candidates = [
          snapNiceNumber(low + span * 0.25),
          snapNiceNumber(low + span * 0.5),
          snapNiceNumber(low + span * 0.75),
        ];
        const unique = Array.from(new Set(candidates)).sort((a, b) => a - b);
        if (unique.length >= 2) {
          breakpoints = unique;
        }
      }
    }
  }

  const fmt = (val: number) => formatFilterCurrencyAmount(val, code);
  const first = breakpoints[0]!;
  const presets: PriceFilterPreset[] = [
    { label: `Under ${fmt(first)}`, min: "", max: String(first) },
  ];

  for (let i = 0; i < breakpoints.length - 1; i++) {
    const start = breakpoints[i]!;
    const end = breakpoints[i + 1]!;
    presets.push({
      label: `${fmt(start)} - ${fmt(end)}`,
      min: String(start),
      max: String(end),
    });
  }

  const last = breakpoints[breakpoints.length - 1]!;
  presets.push({ label: `${fmt(last)}+`, min: String(last), max: "" });
  return presets;
}

export { KNOWN_CURRENCIES, getCurrencyMetadata };
