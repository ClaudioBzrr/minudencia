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

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  const index = Number(monthNumber) - 1;
  const name = MONTHS_PT[index] ?? month;
  return `${name} de ${year}`;
}

export function monthShortLabel(month: string): string {
  const [year, monthNumber] = month.split("-");
  const name = MONTHS_PT[Number(monthNumber) - 1] ?? month;
  return `${name.slice(0, 3)}/${year}`;
}

type Numeric = string | number | { toString(): string };

function numeric(value: Numeric): number {
  return Number(value.toString());
}

export function brl(value: Numeric): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric(value));
}

export function usd(value: Numeric): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric(value));
}

export function signedBrl(value: Numeric): string {
  const n = numeric(value);
  const formatted = brl(Math.abs(n));
  return n < 0 ? `−${formatted}` : `+${formatted}`;
}
