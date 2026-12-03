import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { AssistantDrawer } from "@/components/assistant-drawer";
import { CountUp } from "@/components/count-up";
import { HistoryChart } from "@/components/history-chart";
import { PageSkeleton, RefreshBar } from "@/components/page-skeleton";
import { StatementTable } from "@/components/statement-table";
import { Waterfall } from "@/components/waterfall";
import { useDemo } from "@/contexts/demo-context";
import { useApi } from "@/hooks/use-api";
import { useI18n } from "@/i18n";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed, tone } from "@/utils/format";

export function InvestorDashboardPage() {
  const { profile } = useDemo();
  const { locale, pick } = useI18n();
  const [month, setMonth] = useState<string | undefined>(undefined);
  const { data, error, loading } = useApi(() => demoApi.dashboard(month, locale), [month, locale]);
  const statement = useApi(async () => (data ? demoApi.statement(data.month, locale) : null), [data?.month, locale]);

  useEffect(() => {
    if (data && !month) setMonth(data.month);
  }, [data, month]);

  const summary = data?.summary;
  const netFlow = summary ? Number(summary.contributionsBrl) - Number(summary.redemptionsBrl) : 0;

  return (
    <AppShell active="app">
      <div className="container page" aria-busy={loading}>
        <div className="page-head">
          <div>
            <span className="eyebrow">{pick("Seu mês em 30 segundos", "Your month in 30 seconds")}</span>
            <h1>
              {pick("Olá, ", "Hello, ")}
              {profile?.displayName.split(" ")[0] ?? pick("investidor", "investor")}.
            </h1>
            <p className="sub">
              {data ? (
                <>
                  {data.portfolio.fundName} · {data.portfolio.label}
                  <span className="sub-month"> · {monthLabel(data.month)}</span>
                </>
              ) : (
                pick("Carregando seu extrato…", "Loading your statement…")
              )}
            </p>
          </div>
          <div className="head-tools">
            {data && (
              <div className="select-field">
                <label className="select-field__label" htmlFor="month-select">{pick("Mês", "Month")}</label>
                <select
                  id="month-select"
                  className="select select--month"
                  value={data.month}
                  onChange={(event) => setMonth(event.target.value)}
                >
                  {data.months.map((point) => (
                    <option key={point.month} value={point.month}>
                      {monthShort(point.month)} · {Number(point.resultBrl) < 0 ? pick("resultado negativo", "negative result") : signed(point.resultBrl)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {data && (
              <>
                <a
                  className="button button--ghost button--small pdf-link"
                  href={demoApi.statementPdfUrl(data.month, locale)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {pick("Baixar extrato", "Download statement")}
                </a>
                <Link className="button button--small" to={`/app/extrato/${data.month}`}>
                  {pick("Abrir extrato", "Open statement")}
                </Link>
              </>
            )}
          </div>
        </div>

        {loading && data && (
          <RefreshBar label={pick("Atualizando o extrato…", "Updating the statement…")} />
        )}

        {loading && !data && (
          <PageSkeleton label={pick("Carregando o extrato e calculando a atribuição…", "Loading the statement and calculating attribution…")} />
        )}

        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>{pick("Não consegui carregar o extrato", "I couldn't load the statement")}</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && summary && (
          <div className="stack-lg data-transition" key={data.month}>
            <section className={`summary-hero ${Number(summary.resultBrl) < 0 ? "summary-hero--negative" : ""}`}>
              <div className="summary-main">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div className="patrimony-label">{pick("Patrimônio em reais", "Portfolio value in BRL")}</div>
                  <span className={`pill ${summary.reconciled ? "pill--green" : "pill--coral"}`}>
                    {summary.reconciled ? pick("✓ Fecha", "✓ Balanced") : pick("⚠ Divergência", "⚠ Mismatch")}
                  </span>
                </div>
                <CountUp className="patrimony" value={Number(summary.closingBrl)} format="brl" />
                <div className="patrimony-usd">
                  <CountUp inline value={Number(summary.closingUsd)} format="usd" />{" "}
                  {pick("em cotas", "in units")}
                </div>
                <p className="narrative">{summary.narrative}</p>
                <div className="summary-foot">
                  <span className={`pill ${tone(summary.resultBrl) === "negative" ? "pill--coral" : "pill--green"}`}>
                    {pick("Resultado", "Result")} {signed(summary.resultBrl)}
                  </span>
                  <span className="pill">{pick("Retorno no mês", "Monthly return")} {pct(summary.returnPct)}</span>
                  <span className="pill">{pick("Taxas", "Fees")} {brl(summary.feesBrl)}</span>
                </div>
              </div>

              <div className="summary-side">
                <div className="mini-stat">
                  <div className="k">{pick("Variação do mês", "Change for the month")}</div>
                  <CountUp
                    className={`v ${tone(summary.changeBrl)}`}
                    value={Number(summary.changeBrl)}
                    format="signed"
                  />
                  <div className="d">{pick("inclui aportes e resgates", "includes contributions and redemptions")}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">{pick("Resultado do mês", "Result for the month")}</div>
                  <CountUp
                    className={`v ${tone(summary.resultBrl)}`}
                    value={Number(summary.resultBrl)}
                    format="signed"
                  />
                  <div className="d">{pick("fundo + dólar − taxas", "fund + dollar − fees")}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">{pick("Aporte do mês", "Contributions this month")}</div>
                  <CountUp className="v" value={Number(summary.contributionsBrl)} format="brl" />
                  <div className="d">{pick("não é rendimento", "not investment return")}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">{pick("Resgate do mês", "Redemptions this month")}</div>
                  <CountUp className="v" value={Number(summary.redemptionsBrl)} format="brl" />
                  <div className="d">{pick("saída de capital", "capital withdrawn")}</div>
                </div>
              </div>
            </section>

            <div className="flow-callout">
              <strong>
                {netFlow >= 0
                  ? pick("Aporte não é lucro.", "A contribution is not profit.")
                  : pick("Resgate não é prejuízo.", "A redemption is not a loss.")}
              </strong>
              <p>
                {netFlow === 0
                  ? pick(
                      "Não houve aporte nem resgate no mês; a variação do patrimônio é o próprio resultado do investimento.",
                      "There were no contributions or redemptions this month; the change in portfolio value is the investment result itself.",
                    )
                  : netFlow > 0
                    ? locale === "en"
                      ? `Of this ${signed(summary.changeBrl)} change, ${brl(netFlow)} came from net contributions. The investment ${Number(summary.resultBrl) >= 0 ? `added ${signed(summary.resultBrl)}` : `reduced the portfolio by ${brl(Math.abs(Number(summary.resultBrl)))}`}.`
                      : `Deste movimento de ${signed(summary.changeBrl)}, ${brl(netFlow)} vieram de aporte líquido. O investimento ${Number(summary.resultBrl) >= 0 ? "contribuiu com" : "custou"} ${signed(summary.resultBrl)}.`
                    : locale === "en"
                      ? `Of this ${signed(summary.changeBrl)} change, ${brl(Math.abs(netFlow))} left in net redemptions. The investment ${Number(summary.resultBrl) >= 0 ? `added ${signed(summary.resultBrl)}` : `reduced the portfolio by ${brl(Math.abs(Number(summary.resultBrl)))}`}.`
                      : `Deste movimento de ${signed(summary.changeBrl)}, ${brl(Math.abs(netFlow))} saíram em resgates líquidos. O investimento ${Number(summary.resultBrl) >= 0 ? "contribuiu com" : "custou"} ${signed(summary.resultBrl)}.`}
              </p>
            </div>

            <section className="card">
                  <div className="table-title">
                    <div>
                      <h2>{pick("De onde veio o resultado", "Where the result came from")}</h2>
                    </div>
                    <span className="small muted">{pick("fundo · dólar · taxas · combinado", "fund · dollar · fees · combined")}</span>
                  </div>
                  <Waterfall summary={summary} />
                  <p className="small muted" style={{ marginTop: 14 }}>
                    {pick(
                      "A soma dos quatro componentes menos as taxas fecha exatamente o resultado do mês. O resíduo de arredondamento fica explícito na linha “combinado”.",
                      "The four components minus fees add up exactly to the month's result. The rounding residual is shown explicitly on the “combined” line.",
                    )}
                  </p>
                </section>

                <section className="card">
                  <div className="table-title">
                    <div>
                      <h2>{pick("12 meses de patrimônio", "12 months of portfolio value")}</h2>
                    </div>
                    <span className="small muted">{pick("clique em um ponto ou use a tabela", "click a point or use the table")}</span>
                  </div>
                  <HistoryChart months={data.months} selected={data.month} onSelect={setMonth} />
                </section>

                <section className="card">
                  <div className="table-title">
                    <div>
                      <h2>{pick("Extrato do mês", "Monthly statement")}</h2>
                    </div>
                    <Link className="button button--ghost button--small" to={`/app/extrato/${data.month}`}>
                      {pick("Abrir extrato", "Open statement")}
                    </Link>
                  </div>
                  <StatementTable lines={statement.data?.lines.slice(0, 6) ?? []} />
                  <p className="table-hint">{pick("Deslize a tabela para ver câmbio e cotas.", "Scroll the table to see FX rate and units.")}</p>
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {statement.data
                      ? locale === "en"
                        ? `Preview of the first 6 of ${statement.data.lines.length} lines. Every line can be cited by the assistant.`
                        : `Prévia das 6 primeiras linhas de ${statement.data.lines.length}. Cada linha é citável pelo assistente.`
                      : pick("Carregando as linhas do extrato…", "Loading statement lines…")}
                  </p>
                </section>
          </div>
        )}
        {data && <AssistantDrawer mode="investor" month={data.month} />}
      </div>
    </AppShell>
  );
}
