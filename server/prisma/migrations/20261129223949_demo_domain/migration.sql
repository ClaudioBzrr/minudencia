-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('contribution', 'redemption', 'fee');

-- CreateEnum
CREATE TYPE "StatementLineKind" AS ENUM ('opening', 'contribution', 'redemption', 'fee', 'asset_effect', 'fx_effect', 'interaction', 'closing');

-- CreateTable
CREATE TABLE "agencies" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "advisors" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "advisors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investor_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "advisorId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "riskProfile" TEXT NOT NULL DEFAULT 'moderado',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funds" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolios" (
    "id" TEXT NOT NULL,
    "investorId" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Carteira principal',
    "openingDate" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_rates" (
    "id" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "month" TEXT NOT NULL,
    "navUsd" DECIMAL(18,6) NOT NULL,
    "usdBrl" DECIMAL(18,6) NOT NULL,

    CONSTRAINT "market_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "occurredAt" DATE NOT NULL,
    "month" TEXT NOT NULL,
    "amountBrl" DECIMAL(18,2) NOT NULL,
    "amountUsd" DECIMAL(18,2) NOT NULL,
    "fxRate" DECIMAL(18,6) NOT NULL,
    "units" DECIMAL(18,6) NOT NULL,
    "navUsd" DECIMAL(18,6) NOT NULL,
    "feeBrl" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statements" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "openingBrl" DECIMAL(18,2) NOT NULL,
    "closingBrl" DECIMAL(18,2) NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statement_lines" (
    "id" TEXT NOT NULL,
    "statementId" TEXT NOT NULL,
    "lineNumber" INTEGER NOT NULL,
    "kind" "StatementLineKind" NOT NULL,
    "occurredAt" DATE,
    "description" TEXT NOT NULL,
    "amountBrl" DECIMAL(18,2) NOT NULL,
    "amountUsd" DECIMAL(18,2),
    "fxRate" DECIMAL(18,6),
    "units" DECIMAL(18,6),
    "navUsd" DECIMAL(18,6),
    "metadata" JSONB,

    CONSTRAINT "statement_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_summaries" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "openingBrl" DECIMAL(18,2) NOT NULL,
    "closingBrl" DECIMAL(18,2) NOT NULL,
    "openingUsd" DECIMAL(18,2) NOT NULL,
    "closingUsd" DECIMAL(18,2) NOT NULL,
    "openingUnits" DECIMAL(18,6) NOT NULL,
    "closingUnits" DECIMAL(18,6) NOT NULL,
    "openingNavUsd" DECIMAL(18,6) NOT NULL,
    "closingNavUsd" DECIMAL(18,6) NOT NULL,
    "openingFxRate" DECIMAL(18,6) NOT NULL,
    "closingFxRate" DECIMAL(18,6) NOT NULL,
    "contributionsBrl" DECIMAL(18,2) NOT NULL,
    "redemptionsBrl" DECIMAL(18,2) NOT NULL,
    "feesBrl" DECIMAL(18,2) NOT NULL,
    "assetEffectBrl" DECIMAL(18,2) NOT NULL,
    "fxEffectBrl" DECIMAL(18,2) NOT NULL,
    "interactionBrl" DECIMAL(18,2) NOT NULL,
    "resultBrl" DECIMAL(18,2) NOT NULL,
    "changeBrl" DECIMAL(18,2) NOT NULL,
    "returnPct" DECIMAL(18,4) NOT NULL,
    "reconciled" BOOLEAN NOT NULL DEFAULT true,
    "checksum" TEXT NOT NULL,
    "narrative" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "monthly_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "agencies_organizationId_idx" ON "agencies"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "agencies_organizationId_slug_key" ON "agencies"("organizationId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "advisors_userId_key" ON "advisors"("userId");

-- CreateIndex
CREATE INDEX "advisors_agencyId_idx" ON "advisors"("agencyId");

-- CreateIndex
CREATE UNIQUE INDEX "investor_profiles_userId_key" ON "investor_profiles"("userId");

-- CreateIndex
CREATE INDEX "investor_profiles_advisorId_idx" ON "investor_profiles"("advisorId");

-- CreateIndex
CREATE INDEX "portfolios_investorId_idx" ON "portfolios"("investorId");

-- CreateIndex
CREATE INDEX "market_rates_fundId_month_idx" ON "market_rates"("fundId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "market_rates_fundId_date_key" ON "market_rates"("fundId", "date");

-- CreateIndex
CREATE INDEX "transactions_portfolioId_month_idx" ON "transactions"("portfolioId", "month");

-- CreateIndex
CREATE INDEX "statements_portfolioId_idx" ON "statements"("portfolioId");

-- CreateIndex
CREATE UNIQUE INDEX "statements_portfolioId_month_key" ON "statements"("portfolioId", "month");

-- CreateIndex
CREATE INDEX "statement_lines_statementId_idx" ON "statement_lines"("statementId");

-- CreateIndex
CREATE UNIQUE INDEX "statement_lines_statementId_lineNumber_key" ON "statement_lines"("statementId", "lineNumber");

-- CreateIndex
CREATE INDEX "monthly_summaries_portfolioId_idx" ON "monthly_summaries"("portfolioId");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_summaries_portfolioId_month_key" ON "monthly_summaries"("portfolioId", "month");

-- AddForeignKey
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advisors" ADD CONSTRAINT "advisors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "advisors" ADD CONSTRAINT "advisors_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investor_profiles" ADD CONSTRAINT "investor_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investor_profiles" ADD CONSTRAINT "investor_profiles_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "advisors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolios" ADD CONSTRAINT "portfolios_investorId_fkey" FOREIGN KEY ("investorId") REFERENCES "investor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolios" ADD CONSTRAINT "portfolios_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "market_rates" ADD CONSTRAINT "market_rates_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statements" ADD CONSTRAINT "statements_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_lines" ADD CONSTRAINT "statement_lines_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_summaries" ADD CONSTRAINT "monthly_summaries_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
