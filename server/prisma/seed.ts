import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { generateDemoDataset } from "../src/domain/demo/dataset";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" }),
});

function date(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

async function main() {
  console.log("Seed: generating deterministic demo dataset...");
  const dataset = generateDemoDataset();

  console.log("Seed: clearing previous demo data...");
  await prisma.statementLine.deleteMany();
  await prisma.statement.deleteMany();
  await prisma.monthlySummary.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.portfolio.deleteMany();
  await prisma.marketRate.deleteMany();
  await prisma.investorProfile.deleteMany();
  await prisma.advisor.deleteMany();
  await prisma.agency.deleteMany();
  await prisma.fund.deleteMany();

  const organization = await prisma.organization.upsert({
    where: { slug: "glina-demo" },
    create: { name: "Glina Demo", slug: "glina-demo", plan: "pro", active: true },
    update: { name: "Glina Demo", active: true },
  });

  const users = [
    ...dataset.advisors.map((advisor) => ({
      key: advisor.key,
      email: advisor.email,
      name: advisor.displayName,
      role: "member" as const,
    })),
    ...dataset.investors.map((investor) => ({
      key: investor.key,
      email: investor.email,
      name: investor.displayName,
      role: "member" as const,
    })),
    { key: dataset.manager.key, email: dataset.manager.email, name: dataset.manager.displayName, role: "owner" as const },
  ];

  console.log(`Seed: upserting ${users.length} demo users...`);
  const userIds = new Map<string, string>();
  for (const user of users) {
    const record = await prisma.user.upsert({
      where: { email: user.email },
      create: {
        email: user.email,
        name: user.name,
        passwordHash: null,
        emailVerifiedAt: date("2026-01-01"),
        active: true,
        type: "user",
      },
      update: {
        name: user.name,
        passwordHash: null,
        emailVerifiedAt: date("2026-01-01"),
        active: true,
      },
    });
    userIds.set(user.key, record.id);

    await prisma.membership.upsert({
      where: { userId_organizationId: { userId: record.id, organizationId: organization.id } },
      create: { userId: record.id, organizationId: organization.id, role: user.role },
      update: { role: user.role },
    });
  }

  const fund = await prisma.fund.create({
    data: {
      id: dataset.fund.id,
      name: dataset.fund.name,
      description: dataset.fund.description,
      currency: dataset.fund.currency,
    },
  });

  const agencies = new Map<string, string>();
  for (const agency of dataset.agencies) {
    const record = await prisma.agency.create({
      data: {
        id: `agency-${agency.slug}`,
        organizationId: organization.id,
        name: agency.name,
        slug: agency.slug,
      },
    });
    agencies.set(agency.slug, record.id);
  }

  const advisors = new Map<string, string>();
  for (const advisor of dataset.advisors) {
    const record = await prisma.advisor.create({
      data: {
        id: `advisor-${advisor.key}`,
        userId: userIds.get(advisor.key)!,
        agencyId: agencies.get(advisor.agencySlug)!,
        displayName: advisor.displayName,
      },
    });
    advisors.set(advisor.key, record.id);
  }

  for (const investor of dataset.investors) {
    await prisma.investorProfile.create({
      data: {
        id: `investor-${investor.key}`,
        userId: userIds.get(investor.key)!,
        advisorId: advisors.get(investor.advisorKey)!,
        displayName: investor.displayName,
        riskProfile: investor.riskProfile,
      },
    });

    await prisma.portfolio.create({
      data: {
        id: `portfolio-${investor.key}`,
        investorId: `investor-${investor.key}`,
        fundId: fund.id,
        label: investor.portfolioLabel,
        openingDate: date(investor.openingDate),
      },
    });
  }

  console.log(`Seed: inserting ${dataset.rates.length} daily market rates...`);
  await prisma.marketRate.createMany({
    data: dataset.rates.map((rate) => ({
      id: `rate-${rate.date}`,
      fundId: fund.id,
      date: date(rate.date),
      month: rate.month,
      navUsd: rate.navUsd,
      usdBrl: rate.usdBrl,
    })),
  });

  const transactions = dataset.investors.flatMap((investor) => investor.transactions);
  console.log(`Seed: inserting ${transactions.length} ledger entries...`);
  await prisma.transaction.createMany({
    data: transactions.map((transaction) => ({
      id: transaction.id,
      portfolioId: `portfolio-${transaction.id.split("-")[1]}`,
      type: transaction.type,
      occurredAt: date(transaction.date),
      month: transaction.month,
      amountBrl: transaction.amountBrl,
      amountUsd: transaction.amountUsd,
      fxRate: transaction.fxRate,
      units: transaction.units,
      navUsd: transaction.navUsd,
      feeBrl: transaction.feeBrl,
      description: transaction.description,
    })),
  });

  const statements = dataset.investors.flatMap((investor) => investor.statements);
  console.log(`Seed: inserting ${statements.length} monthly statements...`);
  await prisma.statement.createMany({
    data: statements.map((statement) => ({
      id: `stmt-${statement.portfolioKey}-${statement.month}`,
      portfolioId: `portfolio-${statement.portfolioKey}`,
      month: statement.month,
      openingBrl: statement.openingBrl,
      closingBrl: statement.closingBrl,
      generatedAt: new Date(),
      version: 1,
    })),
  });

  const lines = statements.flatMap((statement) =>
    statement.lines.map((line) => ({
      id: `line-${statement.portfolioKey}-${statement.month}-${line.lineNumber}`,
      statementId: `stmt-${statement.portfolioKey}-${statement.month}`,
      lineNumber: line.lineNumber,
      kind: line.kind,
      occurredAt: line.occurredAt ? date(line.occurredAt) : null,
      description: line.description,
      amountBrl: line.amountBrl,
      amountUsd: line.amountUsd,
      fxRate: line.fxRate,
      units: line.units,
      navUsd: line.navUsd,
      metadata: line.metadata ?? undefined,
    })),
  );
  console.log(`Seed: inserting ${lines.length} statement lines...`);
  await prisma.statementLine.createMany({ data: lines });

  const summaries = dataset.investors.flatMap((investor) => investor.summaries);
  console.log(`Seed: inserting ${summaries.length} monthly summaries...`);
  await prisma.monthlySummary.createMany({
    data: summaries.map((summary) => ({
      id: `summary-${summary.portfolioKey}-${summary.month}`,
      portfolioId: `portfolio-${summary.portfolioKey}`,
      month: summary.month,
      openingBrl: summary.openingBrl,
      closingBrl: summary.closingBrl,
      openingUsd: summary.openingUsd,
      closingUsd: summary.closingUsd,
      openingUnits: summary.openingUnits,
      closingUnits: summary.closingUnits,
      openingNavUsd: summary.openingNavUsd,
      closingNavUsd: summary.closingNavUsd,
      openingFxRate: summary.openingFxRate,
      closingFxRate: summary.closingFxRate,
      contributionsBrl: summary.contributionsBrl,
      redemptionsBrl: summary.redemptionsBrl,
      feesBrl: summary.feesBrl,
      assetEffectBrl: summary.assetEffectBrl,
      fxEffectBrl: summary.fxEffectBrl,
      interactionBrl: summary.interactionBrl,
      resultBrl: summary.resultBrl,
      changeBrl: summary.changeBrl,
      returnPct: summary.returnPct,
      reconciled: summary.reconciled,
      checksum: summary.checksum,
      narrative: summary.narrative,
    })),
  });

  const broken = summaries.filter((summary) => !summary.reconciled);
  if (broken.length > 0) {
    throw new Error(`Seed failed: ${broken.length} summaries did not reconcile`);
  }

  console.log("");
  console.log("Seed complete.");
  console.log(`  organization: ${organization.name}`);
  console.log(`  investors:    ${dataset.investors.length}`);
  console.log(`  months:       ${summaries.length}`);
  console.log(`  reconciled:   ${summaries.length}/${summaries.length}`);
  console.log("");
  console.log("Demo entry keys: marina, rafael, lucia, ana, bruno, carla");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
