import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AppShell } from "@/components/app-shell";
import { PageSkeleton, RefreshBar } from "@/components/page-skeleton";
import { StatementTable } from "@/components/statement-table";
import { Waterfall } from "@/components/waterfall";
import { useApi } from "@/hooks/use-api";
import { useI18n, type Locale } from "@/i18n";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed, usd } from "@/utils/format";

const KIND_NAMES: Record<string, Record<Locale, string>> = {
  asset_effect: { pt: "efeito do fundo", en: "fund effect" },
  fx_effect: { pt: "efeito do dólar", en: "dollar effect" },
  fee: { pt: "taxas", en: "fees" },
  interaction: { pt: "efeito combinado", en: "combined effect" },
  contribution: { pt: "aportes", en: "contributions" },
  redemption: { pt: "resgates", en: "redemptions" },
};

export function StatementPage() {
  const params = useParams<{ month: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { locale, pick } = useI18n();
  const month = params.month ?? "2026-11";
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [proofMode, setProofMode] = useState<"none" | "missing" | "duplicate">("none");
  const { data, error, loading } = useApi(() => demoApi.statement(month, locale), [month, locale]);
  const dashboard = useApi(() => demoApi.dashboard(month, locale), [month, locale]);
  const highlightKind = searchParams.get("kind");
  const highlightLabel = highlightKind ? (KIND_NAMES[highlightKind]?.[locale] ?? highlightKind) : "";
  const proofLineNumber = 4;
  const proofLine = data?.lines.find((line) => line.lineNumber === proofLineNumber) ?? null;
  const proofBroken = proofMode !== "none";
  const duplicateLineId = proofLine ? `${proofLine.id}-dup` : undefined;
  const displayLines = data
    ? proofMode === "missing"
      ? data.lines.filter((line) => line.lineNumber !== proofLineNumber)
      : proofMode === "duplicate" && proofLine
        ? [...data.lines, { ...proofLine, id: duplicateLineId! }]
        : data.lines
    : [];
  const proofReason =
    proofMode === "missing"
      ? pick(
          "A linha 4 foi apagada. A soma das partes não fecha; este mês não pode ser calculado.",
          "Line 4 was deleted. The parts no longer add up; this month cannot be calculated.",
        )
      : proofMode === "duplicate"
        ? pick(
            "A linha 4 aparece duas vezes. A soma das partes não fecha; este mês não pode ser calculado.",
            "Line 4 appears twice. The parts no longer add up; this month cannot be calculated.",
          )
        : "";

  useEffect(() => {
    const match = location.hash.match(/linha-(\d+)/);
    setActiveLine(match ? Number(match[1]) : null);
  }, [location.hash]);

  useEffect(() => {
    setProofMode("none");
  }, [month]);

  return (
    <AppShell active="app">
      <div className="container page" aria-busy={loading}>
        <Link to="/app" className="back-link">
          {pick("← Voltar para o resumo", "← Back to the overview")}
        </Link>

        <div className="page-head" style={{ marginTop: 16 }}>
          <div>
            <span className="eyebrow">{pick("Rastreabilidade linha a linha", "Line-by-line traceability")}</span>
            <h1>{pick("Extrato de ", "Statement for ")}{monthLabel(month)}</h1>
            <p className="sub">
              {data ? `${data.portfolio.fundName} · ${data.portfolio.label} · ${data.portfolio.advisorName}` : pick("Carregando…", "Loading…")}
            </p>
          </div>
          <div className="head-tools">
            {dashboard.data && (
              <div className="select-field">
                <label className="select-field__label" htmlFor="statement-month">{pick("Mês", "Month")}</label>
                <select
                  id="statement-month"
                  className="select select--month"
                  value={month}
                  onChange={(event) => navigate(`/app/extrato/${event.target.value}`)}
                >
                  {dashboard.data.months.map((point) => (
                    <option key={point.month} value={point.month}>
                      {monthShort(point.month)} · {Number(point.resultBrl) < 0 ? pick("resultado negativo", "negative result") : signed(point.resultBrl)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <a
              className="button button--ghost button--small"
              href={demoApi.statementPdfUrl(month, locale)}
              target="_blank"
              rel="noreferrer"
            >
              {pick("Baixar extrato", "Download statement")}
            </a>
          </div>
        </div>

        {loading && data && (
          <RefreshBar label={pick("Atualizando as linhas do extrato…", "Updating statement lines…")} />
        )}
        {loading && !data && (
          <PageSkeleton label={pick("Carregando as linhas do extrato…", "Loading statement lines…")} />
        )}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>{pick("Não consegui abrir este extrato", "I couldn't open this statement")}</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg data-transition" key={data.month}>
            {proofBroken ? (
              <section className="summary-hero summary-hero--broken">
                <div className="summary-main">
                  <div className="patrimony-label">{pick("Conferência interrompida", "Check interrupted")}</div>
                  <p className="narrative">{proofReason}</p>
                  <div className="summary-foot">
                    <span className="pill pill--coral">{pick("Não foi possível calcular", "Could not calculate")}</span>
                  </div>
                </div>
                <div className="summary-side">
                  <div className="mini-stat">
                    <div className="k">{pick("Linha afetada", "Affected line")}</div>
                    <div className="v negative">{proofLineNumber}</div>
                    <div className="d">
                      {proofMode === "missing" ? pick("ausente", "missing") : pick("duplicada", "duplicated")}
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <section className="summary-hero" style={{ padding: 22 }}>
                <div className="summary-main">
                  <div className="patrimony-label">{pick("Saldo final em reais", "Closing balance in BRL")}</div>
                  <div className="patrimony" style={{ fontSize: "clamp(2rem, 4.8vw, 3rem)" }}>{brl(data.summary.closingBrl)}</div>
                  <div className="patrimony-usd">{usd(data.summary.closingUsd)}</div>
                  <p className="narrative">{data.summary.narrative}</p>
                </div>
                <div className="summary-side">
                  <div className="mini-stat">
                    <div className="k">{pick("Variação", "Change")}</div>
                    <div className={`v ${Number(data.summary.changeBrl) >= 0 ? "positive" : "negative"}`}>{signed(data.summary.changeBrl)}</div>
                  </div>
                  <div className="mini-stat">
                    <div className="k">{pick("Resultado", "Result")}</div>
                    <div className={`v ${Number(data.summary.resultBrl) >= 0 ? "positive" : "negative"}`}>{signed(data.summary.resultBrl)}</div>
                  </div>
                  <div className="mini-stat">
                    <div className="k">{pick("Retorno", "Return")}</div>
                    <div className="v">{pct(data.summary.returnPct)}</div>
                  </div>
                  <div className="mini-stat">
                    <div className="k">{pick("Taxas", "Fees")}</div>
                    <div className="v">{brl(data.summary.feesBrl)}</div>
                  </div>
                </div>
              </section>
            )}

            <section className={`card proof-lab${proofBroken ? " proof-lab--broken" : ""}`} aria-labelledby="proof-lab-title">
              <div className="table-title">
                <div>
                  <span className="eyebrow">{pick("Modo demonstração", "Demo mode")}</span>
                  <h2 id="proof-lab-title">{pick("Quebre o extrato", "Break the statement")}</h2>
                </div>
                <span className={`pill ${proofBroken ? "pill--coral" : "pill--green"}`}>
                  {proofMode === "none"
                    ? pick("✓ intacto", "✓ intact")
                    : proofMode === "missing"
                      ? pick("linha ausente", "missing line")
                      : pick("linha duplicada", "duplicated line")}
                </span>
              </div>
              <p className="small muted">
                {pick(
                  "Apague ou duplique a linha 4 só nesta tela. O extrato deve recusar o cálculo e apontar a linha. O banco, o PDF e os dados originais não são alterados.",
                  "Delete or duplicate line 4 in this view only. The statement must refuse the calculation and point to the line. The database, the PDF and the original data are unchanged.",
                )}
              </p>
              <div className="proof-lab__actions">
                <button
                  type="button"
                  className={`button button--small proof-lab__button${proofMode === "missing" ? " is-active" : " button--ghost"}`}
                  aria-pressed={proofMode === "missing"}
                  onClick={() => setProofMode(proofMode === "missing" ? "none" : "missing")}
                >
                  {pick("Apagar linha 4", "Delete line 4")}
                </button>
                <button
                  type="button"
                  className={`button button--small proof-lab__button${proofMode === "duplicate" ? " is-active" : " button--ghost"}`}
                  aria-pressed={proofMode === "duplicate"}
                  onClick={() => setProofMode(proofMode === "duplicate" ? "none" : "duplicate")}
                >
                  {pick("Duplicar linha 4", "Duplicate line 4")}
                </button>
                <button
                  type="button"
                  className="button button--small button--ghost"
                  disabled={proofMode === "none"}
                  onClick={() => setProofMode("none")}
                >
                  {pick("Restaurar", "Restore")}
                </button>
              </div>
              {proofBroken && (
                <div className="proof-lab__alert" role="alert">
                  {proofReason}
                </div>
              )}
            </section>

            {highlightKind && !proofBroken && (
              <div className="timeline-note">
                <span aria-hidden="true">↳</span>
                <span>
                  {pick("Linhas destacadas: ", "Highlighted lines: ")}
                  <strong>{highlightLabel}</strong>.{" "}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      next.delete("kind");
                      setSearchParams(next);
                    }}
                  >
                    {pick("Limpar destaque", "Clear highlight")}
                  </button>
                </span>
              </div>
            )}

            {activeLine && !proofBroken && (
              <div className="timeline-note">
                <span aria-hidden="true">↳</span>
                <span>
                  {locale === "en" ? (
                    <>
                      You arrived from the citation for <strong>line {activeLine}</strong>. It is highlighted in the statement.
                    </>
                  ) : (
                    <>
                      Você chegou pela citação da <strong>linha {activeLine}</strong>. Ela está destacada no extrato.
                    </>
                  )}
                </span>
              </div>
            )}

            <div className={`layout-main-aside${proofBroken ? " proof-broken" : ""}`}>
              <div className="stack-lg">
                <section className="card">
                  <div className="table-title">
                    <div>
                      <h2>{pick("Linhas do extrato", "Statement lines")}</h2>
                    </div>
                    <span className="pill">
                      {locale === "en"
                        ? `${displayLines.length} ${displayLines.length === 1 ? "line" : "lines"}`
                        : `${displayLines.length} linhas`}
                    </span>
                  </div>
                  <StatementTable
                    lines={displayLines}
                    highlightKind={highlightKind}
                    activeLine={activeLine}
                    brokenLine={proofBroken ? proofLineNumber : null}
                    duplicateLineId={proofMode === "duplicate" ? duplicateLineId : undefined}
                  />
                  <p className="table-hint">{pick("Deslize a tabela para ver câmbio e cotas.", "Scroll the table to see FX rate and units.")}</p>
                </section>

                <section className="card">
                  <h2 style={{ fontSize: "1.35rem", marginTop: 6 }}>{pick("Por que cada número é o que é", "Why each number is what it is")}</h2>
                  <div className="grid-2" style={{ marginTop: 14 }}>
                    <div className="formula">
                      <div className="fk">{pick("Efeito do fundo", "Fund effect")}</div>
                      <div className="fv">{pick("unidades × câmbio de entrada × (NAV de saída − NAV de entrada)", "units × entry FX × (closing NAV − opening NAV)")}</div>
                    </div>
                    <div className="formula">
                      <div className="fk">{pick("Efeito do dólar", "Dollar effect")}</div>
                      <div className="fv">{pick("unidades × NAV de entrada × (câmbio de saída − câmbio de entrada)", "units × opening NAV × (closing FX − opening FX)")}</div>
                    </div>
                    <div className="formula">
                      <div className="fk">{pick("Efeito combinado", "Combined effect")}</div>
                      <div className="fv">{pick("unidades × ΔNAV × Δcâmbio — o resíduo que fecha a conta", "units × ΔNAV × ΔFX — the residual that balances the account")}</div>
                    </div>
                    <div className="formula">
                      <div className="fk">{pick("Identidade contábil", "Accounting identity")}</div>
                      <div className="fv">
                        {pick(
                          "fechamento = abertura + aportes − resgates − taxas + fundo + dólar + combinado",
                          "closing = opening + contributions − redemptions − fees + fund + dollar + combined",
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="small muted" style={{ marginTop: 12 }}>
                    {locale === "en" ? (
                      <>
                        The check runs on the server and in CI. This month is{" "}
                        {data.summary.reconciled ? "reconciled" : "not reconciled"}: verification code{" "}
                        {data.summary.checksum.slice(0, 16)}…
                      </>
                    ) : (
                      <>
                        A conferência é feita no servidor e no CI. Este mês está {data.summary.reconciled ? "reconciliado" : "com divergência"}:
                        código de verificação {data.summary.checksum.slice(0, 16)}…
                      </>
                    )}
                  </p>
                </section>
              </div>

              <aside className="aside-sticky">
                <section className="card">
                  <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>{pick("De onde veio", "Where it came from")}</h2>
                  <div style={{ marginTop: 16 }}>
                    <Waterfall summary={data.summary} />
                  </div>
                </section>
                <section className="card" style={{ marginTop: 18 }}>
                  <div className="stack" style={{ marginTop: 10 }}>
                    <div className="row-between">
                      <span className="small muted">{pick("Abertura", "Opening")}</span>
                      <strong className="tabular">{brl(data.summary.openingBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">{pick("Aportes", "Contributions")}</span>
                      <strong className="tabular positive">{brl(data.summary.contributionsBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">{pick("Resgates", "Redemptions")}</span>
                      <strong className="tabular">{brl(data.summary.redemptionsBrl)}</strong>
                    </div>
                    <div className="row-between">
                      <span className="small muted">{pick("Taxas", "Fees")}</span>
                      <strong className="tabular negative">{brl(data.summary.feesBrl)}</strong>
                    </div>
                    <hr className="divider" />
                    <div className="row-between">
                      <span className="small muted">{pick("Fechamento", "Closing")}</span>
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
