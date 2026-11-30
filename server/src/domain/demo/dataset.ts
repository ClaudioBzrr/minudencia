import { buildMonthAttribution } from "@/domain/attribution";
import type { MonthAttribution, StatementLineDraft } from "@/domain/attribution";

export type DemoRate = {
  date: string;
  month: string;
  navUsd: string;
  usdBrl: string;
};

export type DemoTransaction = {
  id: string;
  type: "contribution" | "redemption" | "fee";
  date: string;
  month: string;
  units: string;
  navUsd: string;
  fxRate: string;
  amountBrl: string;
  amountUsd: string;
  feeBrl: string;
  description: string;
};

export type DemoSummary = MonthAttribution & {
  portfolioKey: string;
};

export type DemoStatement = {
  portfolioKey: string;
  month: string;
  openingBrl: string;
  closingBrl: string;
  lines: StatementLineDraft[];
};

export type DemoInvestor = {
  key: string;
  email: string;
  displayName: string;
  advisorKey: string;
  agencySlug: string;
  riskProfile: string;
  portfolioKey: string;
  portfolioLabel: string;
  openingDate: string;
  transactions: DemoTransaction[];
  summaries: DemoSummary[];
  statements: DemoStatement[];
};

export type DemoAdvisor = {
  key: string;
  email: string;
  displayName: string;
  agencySlug: string;
};

export type DemoAgency = {
  slug: string;
  name: string;
};

export type DemoDataset = {
  fund: { id: string; name: string; description: string; currency: string };
  rates: DemoRate[];
  agencies: DemoAgency[];
  advisors: DemoAdvisor[];
  investors: DemoInvestor[];
  manager: { key: string; email: string; displayName: string };
  agenciesByName: Record<string, string>;
};

type InvestorConfig = {
  key: string;
  email: string;
  displayName: string;
  advisorKey: string;
  agencySlug: string;
  riskProfile: string;
  initialAmountBrl: number;
  initialDate: string;
  monthlyContribution?: { amountBrl: number; day: number; startMonth: string };
  monthlyRedemption?: { amountBrl: number; day: number; startMonth: string };
  oneOffRedemptions?: { date: string; amountBrl: number }[];
  feeRate: number;
  minFeeBrl: number;
};

const MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return isoDate(new Date(Date.UTC(year, monthNumber, 0)));
}

function dateInMonth(month: string, day: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return isoDate(new Date(Date.UTC(year, monthNumber - 1, Math.min(day, new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()))));
}

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function generateRates(): DemoRate[] {
  const rand = mulberry32(20261129);
  const start = new Date(Date.UTC(2025, 11, 31));
  const end = new Date(Date.UTC(2026, 11, 31));

  const shocks: Record<string, { nav?: number; fx?: number }> = {
    "2026-03-18": { fx: -0.035 },
    "2026-06-10": { nav: 0.035 },
    "2026-08-05": { fx: 0.045 },
    "2026-09-22": { nav: -0.045 },
    "2026-10-15": { fx: -0.03 },
    "2026-11-20": { nav: 0.03 },
  };

  let nav = 10;
  let fx = 5.1;
  const rates: DemoRate[] = [];

  for (let cursor = start; cursor.getTime() <= end.getTime(); cursor = addDays(cursor, 1)) {
    const date = isoDate(cursor);
    const shock = shocks[date] ?? {};
    const navMove = 0.00035 + (rand() - 0.5) * 0.012 + (shock.nav ?? 0);
    const fxMove = 0.00012 + (rand() - 0.5) * 0.008 + (shock.fx ?? 0);
    nav = Math.max(1, nav * (1 + navMove));
    fx = Math.max(1, fx * (1 + fxMove));

    rates.push({
      date,
      month: date.slice(0, 7),
      navUsd: round(nav, 6).toFixed(6),
      usdBrl: round(fx, 6).toFixed(6),
    });
  }

  return rates;
}

function rateIndex(rates: DemoRate[]): Map<string, DemoRate> {
  return new Map(rates.map((rate) => [rate.date, rate]));
}

function generateInvestor(config: InvestorConfig, rates: DemoRate[], index: Map<string, DemoRate>): DemoInvestor {
  const portfolioKey = config.key;
  const portfolioLabel = "Carteira principal";

  const transactions: DemoTransaction[] = [];
  const summaries: DemoSummary[] = [];
  const statements: DemoStatement[] = [];

  let openingUnits = "0.000000";
  let openingNav = index.get("2025-12-31")?.navUsd ?? "10.000000";
  let openingFx = index.get("2025-12-31")?.usdBrl ?? "5.100000";
  let previousClosing = String(config.initialAmountBrl);

  for (const month of MONTHS) {
    const entries: DemoTransaction[] = [];
    let sequence = 1;
    const add = (entry: Omit<DemoTransaction, "id" | "month">): void => {
      entries.push({
        ...entry,
        id: `tx-${portfolioKey}-${month}-${String(sequence++).padStart(2, "0")}`,
        month,
      });
    };

    if (month === config.initialDate.slice(0, 7)) {
      const rate = index.get(config.initialDate);
      if (!rate) throw new Error(`Missing rate for ${config.initialDate}`);
      const units = round(config.initialAmountBrl / (Number(rate.navUsd) * Number(rate.usdBrl)), 6);
      const amountBrl = units * Number(rate.navUsd) * Number(rate.usdBrl);
      add({
        type: "contribution",
        date: config.initialDate,
        units: units.toFixed(6),
        navUsd: rate.navUsd,
        fxRate: rate.usdBrl,
        amountBrl: round(amountBrl, 2).toFixed(2),
        amountUsd: round(units * Number(rate.navUsd), 2).toFixed(2),
        feeBrl: "0.00",
        description: "Aporte inicial",
      });
    }

    if (config.monthlyContribution && month >= config.monthlyContribution.startMonth) {
      const date = dateInMonth(month, config.monthlyContribution.day);
      const rate = index.get(date);
      if (!rate) throw new Error(`Missing rate for ${date}`);
      const units = round(config.monthlyContribution.amountBrl / (Number(rate.navUsd) * Number(rate.usdBrl)), 6);
      const amountBrl = units * Number(rate.navUsd) * Number(rate.usdBrl);
      add({
        type: "contribution",
        date,
        units: units.toFixed(6),
        navUsd: rate.navUsd,
        fxRate: rate.usdBrl,
        amountBrl: round(amountBrl, 2).toFixed(2),
        amountUsd: round(units * Number(rate.navUsd), 2).toFixed(2),
        feeBrl: "0.00",
        description: "Aporte programado",
      });
    }

    if (config.monthlyRedemption && month >= config.monthlyRedemption.startMonth) {
      const date = dateInMonth(month, config.monthlyRedemption.day);
      const rate = index.get(date);
      if (!rate) throw new Error(`Missing rate for ${date}`);
      const units = round(config.monthlyRedemption.amountBrl / (Number(rate.navUsd) * Number(rate.usdBrl)), 6);
      const amountBrl = units * Number(rate.navUsd) * Number(rate.usdBrl);
      add({
        type: "redemption",
        date,
        units: units.toFixed(6),
        navUsd: rate.navUsd,
        fxRate: rate.usdBrl,
        amountBrl: round(amountBrl, 2).toFixed(2),
        amountUsd: round(units * Number(rate.navUsd), 2).toFixed(2),
        feeBrl: "0.00",
        description: "Resgate programado",
      });
    }

    for (const redemption of config.oneOffRedemptions ?? []) {
      if (redemption.date.slice(0, 7) !== month) continue;
      const rate = index.get(redemption.date);
      if (!rate) throw new Error(`Missing rate for ${redemption.date}`);
      const units = round(redemption.amountBrl / (Number(rate.navUsd) * Number(rate.usdBrl)), 6);
      const amountBrl = units * Number(rate.navUsd) * Number(rate.usdBrl);
      add({
        type: "redemption",
        date: redemption.date,
        units: units.toFixed(6),
        navUsd: rate.navUsd,
        fxRate: rate.usdBrl,
        amountBrl: round(amountBrl, 2).toFixed(2),
        amountUsd: round(units * Number(rate.navUsd), 2).toFixed(2),
        feeBrl: "0.00",
        description: "Resgate",
      });
    }

    const feeDate = lastDayOfMonth(month);
    const feeRate = index.get(feeDate);
    if (!feeRate) throw new Error(`Missing rate for ${feeDate}`);
    const feeBase = month === MONTHS[0] ? config.initialAmountBrl : Number(previousClosing);
    const feeTarget = Math.max(config.minFeeBrl, feeBase * config.feeRate);
    const feeUnits = round(feeTarget / (Number(feeRate.navUsd) * Number(feeRate.usdBrl)), 6);
    if (feeUnits > 0) {
      const feeAmount = feeUnits * Number(feeRate.navUsd) * Number(feeRate.usdBrl);
      add({
        type: "fee",
        date: feeDate,
        units: feeUnits.toFixed(6),
        navUsd: feeRate.navUsd,
        fxRate: feeRate.usdBrl,
        amountBrl: round(feeAmount, 2).toFixed(2),
        amountUsd: round(feeUnits * Number(feeRate.navUsd), 2).toFixed(2),
        feeBrl: round(feeAmount, 2).toFixed(2),
        description: "Taxa da estrutura",
      });
    }

    const closingDate = lastDayOfMonth(month);
    const closingRate = index.get(closingDate);
    if (!closingRate) throw new Error(`Missing closing rate for ${month}`);

    const summary = buildMonthAttribution({
      month,
      opening: { units: openingUnits, nav: openingNav, fx: openingFx },
      closing: { nav: closingRate.navUsd, fx: closingRate.usdBrl },
      entries: entries.map((entry) => ({
        id: entry.id,
        type: entry.type,
        date: entry.date,
        units: entry.units,
        nav: entry.navUsd,
        fx: entry.fxRate,
        amountBrl: entry.amountBrl,
        description: entry.description,
      })),
    });

    if (!summary.reconciled) {
      throw new Error(`Month ${month} for ${portfolioKey} did not reconcile`);
    }

    transactions.push(...entries);
    summaries.push({ ...summary, portfolioKey });
    statements.push({
      portfolioKey,
      month,
      openingBrl: summary.openingBrl,
      closingBrl: summary.closingBrl,
      lines: summary.lines,
    });

    openingUnits = summary.closingUnits;
    openingNav = summary.closingNavUsd;
    openingFx = summary.closingFxRate;
    previousClosing = summary.closingBrl;
  }

  return {
    key: config.key,
    email: config.email,
    displayName: config.displayName,
    advisorKey: config.advisorKey,
    agencySlug: config.agencySlug,
    riskProfile: config.riskProfile,
    portfolioKey,
    portfolioLabel,
    openingDate: config.initialDate,
    transactions,
    summaries,
    statements,
  };
}

export function generateDemoDataset(): DemoDataset {
  const rates = generateRates();
  const index = rateIndex(rates);

  const agencies: DemoAgency[] = [
    { slug: "aurora", name: "Aurora Investimentos" },
    { slug: "meridiano", name: "Meridiano Capital" },
  ];

  const advisors: DemoAdvisor[] = [
    { key: "ana", email: "ana@demo.local", displayName: "Ana Ribeiro", agencySlug: "aurora" },
    { key: "bruno", email: "bruno@demo.local", displayName: "Bruno Salles", agencySlug: "meridiano" },
  ];

  const detailed: InvestorConfig[] = [
    {
      key: "marina",
      email: "marina@demo.local",
      displayName: "Marina Costa",
      advisorKey: "ana",
      agencySlug: "aurora",
      riskProfile: "moderado",
      initialAmountBrl: 20_000,
      initialDate: "2026-01-05",
      monthlyContribution: { amountBrl: 2_000, day: 5, startMonth: "2026-02" },
      oneOffRedemptions: [{ date: "2026-07-15", amountBrl: 5_000 }],
      feeRate: 0.0008,
      minFeeBrl: 5,
    },
    {
      key: "rafael",
      email: "rafael@demo.local",
      displayName: "Rafael Menezes",
      advisorKey: "ana",
      agencySlug: "aurora",
      riskProfile: "arrojado",
      initialAmountBrl: 120_000,
      initialDate: "2026-01-05",
      oneOffRedemptions: [{ date: "2026-09-10", amountBrl: 30_000 }],
      feeRate: 0.0012,
      minFeeBrl: 8,
    },
    {
      key: "lucia",
      email: "lucia@demo.local",
      displayName: "Lúcia Ferraz",
      advisorKey: "bruno",
      agencySlug: "meridiano",
      riskProfile: "conservador",
      initialAmountBrl: 60_000,
      initialDate: "2026-01-05",
      monthlyRedemption: { amountBrl: 1_500, day: 20, startMonth: "2026-02" },
      feeRate: 0.0006,
      minFeeBrl: 5,
    },
  ];

  const syntheticNames = [
    "Helena Prado",
    "Paulo Vieira",
    "Sofia Nunes",
    "Miguel Arantes",
    "Alice Tavares",
    "Théo Barros",
    "Nina Lopes",
    "Davi Rocha",
    "Clara Sampaio",
  ];
  const syntheticInitials = [25_000, 40_000, 55_000, 70_000, 90_000, 18_000, 32_000, 48_000, 65_000];
  const syntheticContributions = [800, 1_200, 1_500, 2_000, 1_000, 600, 900, 1_400, 1_800];

  const synthetic: InvestorConfig[] = syntheticNames.map((displayName, i) => {
    const key = `cliente${i + 1}`;
    const advisorKey = i < 5 ? "ana" : "bruno";
    const agencySlug = i < 5 ? "aurora" : "meridiano";
    return {
      key,
      email: `${key}@demo.local`,
      displayName,
      advisorKey,
      agencySlug,
      riskProfile: ["conservador", "moderado", "arrojado"][i % 3],
      initialAmountBrl: syntheticInitials[i],
      initialDate: "2026-01-05",
      monthlyContribution: i % 2 === 0 ? { amountBrl: syntheticContributions[i], day: 5, startMonth: "2026-02" } : undefined,
      oneOffRedemptions:
        i === 3
          ? [{ date: "2026-08-12", amountBrl: 8_000 }]
          : i === 7
            ? [{ date: "2026-10-05", amountBrl: 4_000 }]
            : [],
      feeRate: 0.0007,
      minFeeBrl: 5,
    };
  });

  const investors = [...detailed, ...synthetic].map((config) => generateInvestor(config, rates, index));

  return {
    fund: {
      id: "fund-global-usd",
      name: "Estrutura Global USD",
      description: "Estrutura fictícia usada apenas na demonstração.",
      currency: "USD",
    },
    rates,
    agencies,
    advisors,
    investors,
    manager: { key: "carla", email: "carla@demo.local", displayName: "Carla Nogueira" },
    agenciesByName: Object.fromEntries(agencies.map((agency) => [agency.slug, agency.name])),
  };
}
