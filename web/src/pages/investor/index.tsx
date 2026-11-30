import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { AssistantPanel } from "@/components/assistant-panel";
import { HistoryChart } from "@/components/history-chart";
import { StatementTable } from "@/components/statement-table";
import { Waterfall } from "@/components/waterfall";
import { useDemo } from "@/contexts/demo-context";
import { useApi } from "@/hooks/use-api";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed, tone } from "@/utils/format";

export function InvestorDashboardPage() {
  const { profile } = useDemo();
  const [month, setMonth] = useState<string | undefined>(undefined);
  const { data, error, loading } = useApi(() => demoApi.dashboard(month), [month]);
  const statement = useApi(async () => (data ? demoApi.statement(data.month) : null), [data?.month]);

  useEffect(() => {
    if (data && !month) setMonth(data.month);
  }, [data, month]);

  const summary = data?.summary;
  const netFlow = summary ? Number(summary.contributionsBrl) - Number(summary.redemptionsBrl) : 0;

  return (
    <AppShell active="app">
      <div className="container page">
        <div className="page-head">
          <div>
            <span className="eyebrow">Seu mês em 30 segundos</span>
            <h1>Olá, {profile?.displayName.split(" ")[0] ?? "investidor"}.</h1>
            <p className="sub">
              {data ? `${data.portfolio.fundName} · ${data.portfolio.label} · ${monthLabel(data.month)}` : "Carregando seu extrato…"}
            </p>
          </div>
          <div className="head-tools">
            {data && (
              <label className="small muted" htmlFor="month-select">
                Mês
                <select
                  id="month-select"
                  className="select"
                  style={{ marginLeft: 8 }}
                  value={data.month}
                  onChange={(event) => setMonth(event.target.value)}
                >
                  {data.months.map((point) => (
                    <option key={point.month} value={point.month}>
                      {monthShort(point.month)} · {Number(point.resultBrl) < 0 ? "resultado negativo" : signed(point.resultBrl)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {data && (
              <>
                <a
                  className="button button--ghost button--small pdf-link"
                  href={demoApi.statementPdfUrl(data.month)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Baixar PDF
                </a>
                <Link className="button button--small" to={`/app/extrato/${data.month}`}>
                  Ver extrato completo
                </Link>
              </>
            )}
          </div>
        </div>

        {loading && !data && (
          <div className="card empty" role="status" aria-live="polite">
            Carregando o extrato e calculando a atribuição…
          </div>
        )}

        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>Não consegui carregar o extrato</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && summary && (
          <div className="stack-lg">
            <section className={`summary-hero ${Number(summary.resultBrl) < 0 ? "summary-hero--negative" : ""}`}>
              <div className="summary-main">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div className="patrimony-label">Patrimônio em reais</div>
                  <span className={`pill ${summary.reconciled ? "pill--green" : "pill--coral"}`}>
                    {summary.reconciled ? "✓ Fecha" : "⚠ Divergência"}
                  </span>
                </div>
                <div className="patrimony">{brl(summary.closingBrl)}</div>
                <div className="patrimony-usd">US$ {Number(summary.closingUsd).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} em cotas</div>
                <p className="narrative">{summary.narrative}</p>
                <div className="summary-foot">
                  <span className={`pill ${tone(summary.resultBrl) === "negative" ? "pill--coral" : "pill--green"}`}>
                    Resultado {signed(summary.resultBrl)}
                  </span>
                  <span className="pill">Retorno {pct(summary.returnPct)}</span>
                  <span className="pill">Taxas {brl(summary.feesBrl)}</span>
                  <span className="pill pill--gold">checksum {summary.checksum.slice(0, 8)}</span>
                </div>
              </div>

              <div className="summary-side">
                <div className="mini-stat">
                  <div className="k">Variação do mês</div>
                  <div className={`v ${tone(summary.changeBrl)}`}>{signed(summary.changeBrl)}</div>
                  <div className="d">inclui aportes e resgates</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Resultado do mês</div>
                  <div className={`v ${tone(summary.resultBrl)}`}>{signed(summary.resultBrl)}</div>
                  <div className="d">fundo + dólar − taxas</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Aporte do mês</div>
                  <div className="v">{brl(summary.contributionsBrl)}</div>
                  <div className="d">não é rendimento</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Resgate do mês</div>
                  <div className="v">{brl(summary.redemptionsBrl)}</div>
                  <div className="d">saída de capital</div>
                </div>
              </div>
            </section>

            <div className="flow-callout">
              <strong>{netFlow >= 0 ? "Aporte não é lucro." : "Resgate não é prejuízo."}</strong>
              <p>
                {netFlow === 0
                  ? "Não houve aporte nem resgate no mês; a variação do patrimônio é o próprio resultado do investimento."
                  : netFlow > 0
                    ? `Deste movimento de ${signed(summary.changeBrl)}, ${brl(netFlow)} vieram de aporte líquido. O investimento ${Number(summary.resultBrl) >= 0 ? "contribuiu com" : "custou"} ${signed(summary.resultBrl)}.`
                    : `Deste movimento de ${signed(summary.changeBrl)}, ${brl(Math.abs(netFlow))} saíram em resgates líquidos. O investimento ${Number(summary.resultBrl) >= 0 ? "contribuiu com" : "custou"} ${signed(summary.resultBrl)}.`}
              </p>
            </div>

            <div className="layout-main-aside">
              <div className="stack-lg">
                <section className="card">
                  <div className="table-title">
                    <div>
                      <span className="eyebrow">Atribuição</span>
                      <h2>De onde veio o resultado</h2>
                    </div>
                    <span className="small muted">fundo · dólar · taxas · combinado</span>
                  </div>
                  <Waterfall summary={summary} />
                  <p className="small muted" style={{ marginTop: 14 }}>
                    A soma dos quatro componentes menos as taxas fecha exatamente o resultado do mês. O resíduo de
                    arredondamento fica explícito na linha “combinado”.
                  </p>
                </section>

                <section className="card">
                  <div className="table-title">
                    <div>
                      <span className="eyebrow">Histórico</span>
                      <h2>12 meses de patrimônio</h2>
                    </div>
                    <span className="small muted">clique em um ponto ou use a tabela</span>
                  </div>
                  <HistoryChart months={data.months} selected={data.month} onSelect={setMonth} />
                </section>

                <section className="card">
                  <div className="table-title">
                    <div>
                      <span className="eyebrow">Rastreabilidade</span>
                      <h2>Extrato do mês</h2>
                    </div>
                    <Link className="button button--ghost button--small" to={`/app/extrato/${data.month}`}>
                      Abrir todas as linhas
                    </Link>
                  </div>
                  <StatementTable lines={statement.data?.lines.slice(0, 6) ?? []} />
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {statement.data
                      ? `Prévia das 6 primeiras linhas de ${statement.data.lines.length}. Cada linha é citável pelo assistente.`
                      : "Carregando as linhas do extrato…"}
                  </p>
                </section>
              </div>

              <aside className="aside-sticky">
                <AssistantPanel mode="investor" month={data.month} />
              </aside>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
