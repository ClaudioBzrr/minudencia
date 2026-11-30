export type FormatLocale = "pt" | "en";

let currentLocale: FormatLocale = "pt";

export function setFormatLocale(locale: FormatLocale): void {
  currentLocale = locale;
}

export function getFormatLocale(): FormatLocale {
  return currentLocale;
}

function tag(): string {
  return currentLocale === "en" ? "en-US" : "pt-BR";
}

const MONTHS_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function brl(value: string | number): string {
  return new Intl.NumberFormat(tag(), {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function usd(value: string | number): string {
  return new Intl.NumberFormat(tag(), {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function signed(value: string | number): string {
  const number = Number(value);
  const formatted = brl(Math.abs(number));
  return number < 0 ? `- ${formatted}` : `+ ${formatted}`;
}

export function signedUsd(value: string | number): string {
  const number = Number(value);
  const formatted = usd(Math.abs(number));
  return number < 0 ? `- ${formatted}` : `+ ${formatted}`;
}

export function pct(value: string | number): string {
  return `${new Intl.NumberFormat(tag(), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Number(value))}%`;
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  const index = Number(monthNumber) - 1;
  const name = (currentLocale === "en" ? MONTHS_EN : MONTHS_PT)[index] ?? month;
  return currentLocale === "en" ? `${name} ${year}` : `${name} de ${year}`;
}

export function monthShort(month: string): string {
  const [year, monthNumber] = month.split("-");
  const names = currentLocale === "en" ? MONTHS_EN : MONTHS_PT;
  const name = (names[Number(monthNumber) - 1] ?? month).slice(0, 3);
  return `${name}/${year.slice(2)}`;
}

export function isoDate(value: string): string {
  const [year, month, day] = value.split("-");
  return currentLocale === "en" ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
}

export function tone(value: string | number): "positive" | "negative" | "neutral" {
  const number = Number(value);
  if (number > 0) return "positive";
  if (number < 0) return "negative";
  return "neutral";
}
