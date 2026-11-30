import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { StatementTable } from "@/components/statement-table";
import { Waterfall } from "@/components/waterfall";
import { useApi } from "@/hooks/use-api";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed } from "@/utils/format";

const KIND_NAMES: Record<string, string> = {
  asset_effect: "efeito do fundo",
  fx_effect: "efeito do dólar",
  fee: "taxas",
  interaction: "efeito combinado",
  contribution: "aportes",
  redemption: "resgates",
};

export function StatementPage() {
  const params = useParams<{ month: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const month = params.month ?? "2026-11";
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const { data, error, loading } = useApi(() => demoApi.statement(month), [month]);
  const dashboard = useApi(() => demoApi.dashboard(month), [month]);
  const highlightKind = searchParams.get("kind");

  useEffect(() => {
    const match = location.hash.match(/linha-(\d+)/);
    setActiveLine(match ? Number(match[1]) : null);
  }, [location.hash]);

  return (
    <AppShell active="app">
      <div className="container page">
        <Link to="/app" className="back-link">
          ← Voltar para o resumo
        </Link>

        <div className="page-head" style={{ marginTop: 16 }}>
          <div>
            <span className="eyebrow">Rastreabilidade linha a linha</span>
            <h1>Extrato de {monthLabel(month)}</h1>
            <p className="sub">
              {data ? `${data.portfolio.fundName} · ${data.portfolio.label} · ${data.portfolio.advisorName}` : "Carregando…"}
            </p>
          </div>
          <div className="head-tools">
            {dashboard.data && (
              <label className="small muted" htmlFor="statement-month">
                Mês
                <select
                  id="statement-month"
                  className="select"
                  style={{ marginLeft: 8 }}
                  value={month}
                  onChange={(event) => navigate(`/app/extrato/${event.target.value}`)}
                >
                  {dashboard.data.months.map((point) => (
                    <option key={point.month} value={point.month}>
                      {monthShort(point.month)} · {Number(point.resultBrl) < 0 ? "resultado negativo" : signed(point.resultBrl)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <a
              className="button button--ghost button--small"
              href={demoApi.statementPdfUrl(month)}
              target="_blank"
              rel="noreferrer"
            >
              Baixar PDF
            </a>
          </div>
        </div>

        {loading && !data && (
          <div className="card empty" role="status" aria-live="polite">
            Carregando as linhas do extrato…
          </div>
        )}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>Não consegui abrir este extrato</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg">
            <section className="summary-hero" style={{ padding: 22 }}>
              <div className="summary-main">
                <div className="patrimony-label">Saldo final em reais</div>
                <div className="patrimony" style={{ fontSize: "clamp(2rem, 4.8vw, 3rem)" }}>{brl(data.summary.closingBrl)}</div>
                <div className="patrimony-usd">US$ {Number(data.summary.closingUsd).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</div>
                <p className="narrative">{data.summary.narrative}</p>
              </div>
              <div className="summary-side">
                <div className="mini-stat">
                  <div className="k">Variação</div>
                  <div className={`v ${Number(data.summary.changeBrl) >= 0 ? "positive" : "negative"}`}>{signed(data.summary.changeBrl)}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Resultado</div>
                  <div className={`v ${Number(data.summary.resultBrl) >= 0 ? "positive" : "negative"}`}>{signed(data.summary.resultBrl)}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Retorno</div>
                  <div className="v">{pct(data.summary.returnPct)}</div>
                </div>
                <div className="mini-stat">
                  <div className="k">Taxas</div>
                  <div className="v">{brl(data.summary.feesBrl)}</div>
                </div>
              </div>
            </section>

            {highlightKind && (
              <div className="timeline-note">
                <span aria-hidden="true">↳</span>
                <span>
                  Linhas destacadas: <strong>{KIND_NAMES[highlightKind] ?? highlightKind}</strong>.{" "}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      next.delete("kind");
                      setSearchParams(next);
                    }}
                  >
                    Limpar destaque
                  </button>
                </span>
              </div>
            )}

            {activeLine && (
              <div className="timeline-note">
                <span aria-hidden="true">↳</span>
                <span>
                  Você chegou pela citação da <strong>linha {activeLine}</strong>. Ela está destacada no extrato.
                </span>
              </div>
            )}

            <div className="layout-main-aside">
              <div className="stack-lg">
                <section className="card">
                  <div className="table-title">
                    <div>
                      <span className="eyebrow">Documento fictício</span>
                      <h2>Linhas do extrato</h2>
                    </div>
                    <span className="pill">{data.lines.length} linhas</span>
                  </div>
                  <StatementTable lines={data.lines} highlightKind={highlightKind} activeLine={activeLine} />
                </section>

                <section className="card">
                  <span className="eyebrow">Memória de cálculo</span>
                  <h2 style={{ fontSize: "1.35rem", marginTop: 6 }}>Por que cada número é o que é</h2>
                  <div className="grid-2" style={{ marginTop: 14 }}>
                    <div className="formula">
                      <div className="fk">Efeito do fundo</div>
                      <div className="fv">unidades × câmbio de entrada × (NAV de saída − NAV de entrada)</div>
                    </div>
                    <div className="formula">
                      <div className="fk">Efeito do dólar</div>
                      <div className="fv">unidades × NAV de entrada × (câmbio de saída − câmbio de entrada)</div>
                    </div>
                    <div className="formula">
                      <div className="fk">Efeito combinado</div>
                      <div className="fv">unidades × ΔNAV × Δcâmbio — o resíduo que fecha a conta</div>
                    </div>
                    <div className="formula">
                      <div className="fk">Identidade contábil</div>
                      <div className="fv">fechamento = abertura + aportes − resgates − taxas + fundo + dólar + combinado</div>
                    </div>
                  </div>
                  <p className="small muted" style={{ marginTop: 12 }}>
                    A conferência é feita no servidor e no CI. Este mês está {data.summary.reconciled ? "reconciliado" : "com divergência"}:
                    checksum {data.summary.checksum.slice(0, 16)}…
                  </p>
                </section>
              </div>

              <aside className="aside-sticky">
                <section className="card">
                  <span className="eyebrow">Resumo do mês</span>
                  <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>De onde veio</h2>
                  <div style={{ marginTop: 16 }}>
                    <Waterfall summary={data.summary} />
                  </div>
                </section>
                <section className="card" style={{ marginTop: 18 }}>
                  <span className="eyebrow">Fechamento</span>
                  <div className="stack" style={{ marginTop: 10 }}>
                    <div className="row-between">
                      <span className="small muted">Abertura</span>
                      <strong className="tabular">{brl(data.summary.openingBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">Aportes</span>
                      <strong className="tabular positive">{brl(data.summary.contributionsBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">Resgates</span>
                      <strong className="tabular">{brl(data.summary.redemptionsBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">Taxas</span>
                      <strong className="tabular negative">{brl(data.summary.feesBrl)}</strong>
                    </div>
                    <hr className="divider" />
                    <div className="row-between">
                      <span className="small muted">Fechamento</span>
                      <strong className="tabular">{brl(data.summary.closingBrl)}</strong>
                    </div>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
