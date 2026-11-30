const MONTHS = [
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

export function brl(value: string | number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function usd(value: string | number): string {
  return new Intl.NumberFormat("pt-BR", {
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
  return `${Number(value).toFixed(1).replace(".", ",")}%`;
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  return `${MONTHS[Number(monthNumber) - 1] ?? month} de ${year}`;
}

export function monthShort(month: string): string {
  const [year, monthNumber] = month.split("-");
  return `${(MONTHS[Number(monthNumber) - 1] ?? month).slice(0, 3)}/${year.slice(2)}`;
}

export function isoDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function tone(value: string | number): "positive" | "negative" | "neutral" {
  const number = Number(value);
  if (number > 0) return "positive";
  if (number < 0) return "negative";
  return "neutral";
}
