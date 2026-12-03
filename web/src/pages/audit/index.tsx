import { AppShell } from "@/components/app-shell";
import { CountUp } from "@/components/count-up";
import { PageSkeleton, RefreshBar } from "@/components/page-skeleton";
import { useApi } from "@/hooks/use-api";
import { useI18n } from "@/i18n";
import { demoApi } from "@/services/demo-api";
import { brl } from "@/utils/format";

export function AuditPage() {
  const { locale, pick } = useI18n();
  const { data, error, loading } = useApi(() => demoApi.audit(locale), [locale]);

  return (
    <AppShell active="audit">
      <div className="container page" aria-busy={loading}>
        <div className="page-head">
          <div>
            <span className="eyebrow">{pick("Prova, não promessa", "Proof, not a promise")}</span>
            <h1>{pick("Auditoria da conta", "Account audit")}</h1>
            <p className="sub">
              {pick(
                "A identidade contábil é verificada em todos os meses de todas as carteiras. Se a soma das partes não fechar, o build falha.",
                "The accounting identity is verified for every month of every portfolio. If the parts don't add up, the build fails.",
              )}
            </p>
          </div>
          {data && (
            <span className={`pill ${data.totals.failed === 0 ? "pill--green" : "pill--coral"}`}>
              {data.totals.failed === 0
                ? pick("✓ Tudo reconcilia", "✓ Everything reconciles")
                : locale === "en"
                  ? `⚠ ${data.totals.failed} ${data.totals.failed === 1 ? "failure" : "failures"}`
                  : `⚠ ${data.totals.failed} falhas`}
            </span>
          )}
        </div>

        {loading && data && (
          <RefreshBar label={pick("Atualizando a auditoria…", "Updating the audit…")} />
        )}
        {loading && !data && (
          <PageSkeleton label={pick("Rodando a conferência…", "Running the check…")} />
        )}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>{pick("Não consegui carregar a auditoria", "Could not load the audit")}</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg data-transition" key={locale}>
            <section className="stat-grid">
              <div className="big-stat">
                <div className="k">{pick("Carteiras", "Portfolios")}</div>
                <CountUp className="v" value={data.totals.portfolios} format="int" />
                <div className="d">{pick("3 perfis detalhados + 9 sintéticos", "3 detailed profiles + 9 synthetic")}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Meses verificados", "Months verified")}</div>
                <CountUp className="v" value={data.totals.months} format="int" />
                <div className="d">{pick("12 meses × 12 carteiras", "12 months × 12 portfolios")}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Reconciliados", "Reconciled")}</div>
                <CountUp className="v positive" value={data.totals.reconciled} format="int" />
                <div className="d">{pick("diferença máxima tolerada: R$ 0,05", "maximum tolerated difference: R$ 0.05")}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Falhas", "Failures")}</div>
                <CountUp
                  className={`v ${data.totals.failed === 0 ? "positive" : "negative"}`}
                  value={data.totals.failed}
                  format="int"
                />
                <div className="d">{pick("qualquer falha quebra o CI", "any failure breaks CI")}</div>
              </div>
            </section>

            <section className="card audit-cash">
              <div className="table-title">
                <div>
                  <span className="eyebrow">{pick("Segundo caminho", "Second path")}</span>
                  <h2>{pick("A segunda conta", "The second check")}</h2>
                </div>
                <span className={`pill ${data.totals.cashFailed === 0 ? "pill--green" : "pill--coral"}`}>
                  {data.totals.cashFailed === 0
                    ? pick("✓ Caixa confere", "✓ Cash reconciles")
                    : pick(`⚠ ${data.totals.cashFailed} falhas`, `⚠ ${data.totals.cashFailed} failures`)}
                </span>
              </div>
              <p className="small muted" style={{ maxWidth: 820 }}>
                {pick(
                  "O resultado também é conferido por caixa: fechamento − abertura − aportes + resgates. As posições são recompostas por unidades × NAV × câmbio, sem usar o motor FIFO. É uma segunda conta, não a mesma fórmula com outro nome.",
                  "The result is also checked by cash flow: closing − opening − contributions + redemptions. Positions are rebuilt from units × NAV × FX, without using the FIFO engine. This is a second calculation, not the same formula under another name.",
                )}
              </p>
              <div className="audit-cash__grid">
                <div className="audit-cash__item">
                  <span className="k">{pick("Meses conferidos", "Months checked")}</span>
                  <strong>{data.totals.cashReconciled}/{data.totals.months}</strong>
                  <small>{pick("caixa, posições e identidade", "cash, positions and identity")}</small>
                </div>
                <div className="audit-cash__item">
                  <span className="k">{pick("Posições", "Positions")}</span>
                  <strong>{data.totals.months * 2}</strong>
                  <small>{pick("abertura e fechamento recalculados por unidades × NAV × câmbio", "opening and closing rebuilt from units × NAV × FX")}</small>
                </div>
                <div className="audit-cash__item">
                  <span className="k">{pick("Diferença máxima", "Max difference")}</span>
                  <strong>{brl(data.totals.maxCashDifference)}</strong>
                  <small>{pick("tolerância de R$ 0,05", "R$ 0.05 tolerance")}</small>
                </div>
              </div>
            </section>

            <section className="card">
              <h2 style={{ fontSize: "1.35rem", marginTop: 6 }}>{pick("A soma das partes tem que fechar", "The parts must add up")}</h2>
              <div className="formula-grid" style={{ marginTop: 14 }}>
                <div className="formula">
                  <div className="fk">{pick("Identidade contábil", "Accounting identity")}</div>
                  <div className="fv">{data.formulas.identity}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Efeito do fundo", "Fund effect")}</div>
                  <div className="fv">{data.formulas.asset}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Efeito do dólar", "Dollar effect")}</div>
                  <div className="fv">{data.formulas.fx}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Efeito combinado", "Combined effect")}</div>
                  <div className="fv">{data.formulas.interaction}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Retorno ponderado", "Weighted return")}</div>
                  <div className="fv">{data.formulas.return}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Arredondamento", "Rounding")}</div>
                  <div className="fv">
                    {pick(
                      "Decimal, 6 casas para cotas/NAV/câmbio; 2 casas para BRL/USD; resíduo explícito na interação.",
                      "Decimal, 6 places for units/NAV/FX; 2 places for BRL/USD; residue explicit in the interaction.",
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="table-title">
                <div>
                  <h2>{pick("Por carteira", "By portfolio")}</h2>
                </div>
                <span className="small muted">{pick("código de verificação do último mês", "last month's verification code")}</span>
              </div>
              <div className="table-wrap table-wrap--cards table-wrap--audit">
                <table className="data">
                  <caption className="sr-only">{pick("Reconciliação mensal por carteira", "Monthly reconciliation by portfolio")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{pick("Investidor", "Investor")}</th>
                      <th scope="col">{pick("Agência", "Agency")}</th>
                      <th scope="col">{pick("Assessor", "Advisor")}</th>
                      <th scope="col" className="num">{pick("Meses", "Months")}</th>
                      <th scope="col" className="num">{pick("Fecham", "Reconciled")}</th>
                      <th scope="col" className="num">{pick("2ª conta", "2nd check")}</th>
                      <th scope="col">{pick("Status", "Status")}</th>
                      <th scope="col">{pick("Verificação", "Verification")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.portfolios.map((row) => (
                      <tr key={row.portfolioId}>
                        <td data-label={pick("Investidor", "Investor")}><strong>{row.investorName}</strong></td>
                        <td className="small muted" data-label={pick("Agência", "Agency")}>{row.agencyName}</td>
                        <td className="small muted" data-label={pick("Assessor", "Advisor")}>{row.advisorName}</td>
                        <td className="num" data-label={pick("Meses", "Months")}>{row.months}</td>
                        <td className="num" data-label={pick("Fecham", "Reconciled")}>{row.reconciled}</td>
                        <td className="num" data-label={pick("2ª conta", "2nd check")}>
                          <span className={`flag ${row.cashFailed === 0 ? "flag--ok" : "flag--negative"}`}>
                            {row.cashReconciled}/{row.months}
                          </span>
                        </td>
                        <td data-label={pick("Status", "Status")}>
                          <span className={`flag ${row.failed === 0 ? "flag--ok" : "flag--negative"}`}>
                            {row.failed === 0
                              ? pick("reconciliado", "reconciled")
                              : locale === "en"
                                ? `${row.failed} ${row.failed === 1 ? "failure" : "failures"}`
                                : `${row.failed} falhas`}
                          </span>
                        </td>
                        <td className="tiny muted" style={{ fontFamily: "ui-monospace, monospace" }} data-label={pick("Verificação", "Verification")}>
                          {row.lastChecksum.slice(0, 16)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>{pick("O mesmo input gera o mesmo código de verificação", "The same input produces the same verification code")}</h2>
              <p className="small muted" style={{ marginTop: 8, maxWidth: 780 }}>
                {pick(
                  "O seed é determinístico: uma série diária fictícia de NAV e USD/BRL, três perfis detalhados e nove clientes de carteira. O motor é uma função pura, testada com Jest; o CI falha se a identidade contábil de qualquer mês não fechar. O PDF e a tela usam as mesmas linhas citáveis.",
                  "The seed is deterministic: a fictional daily series of NAV and USD/BRL, three detailed profiles and nine portfolio clients. The engine is a pure function, tested with Jest; CI fails if the accounting identity of any month does not reconcile. The PDF and the screen use the same citable lines.",
                )}
              </p>
              <div className="grid-3" style={{ marginTop: 14 }}>
                <div className="formula">
                  <div className="fk">{pick("Motor", "Engine")}</div>
                  <div className="fv">{pick("atribuição FIFO por lote + interação explícita", "FIFO lot-level attribution + explicit interaction")}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Testes", "Tests")}</div>
                  <div className="fv">{pick("8 unitários do motor + invariantes de 144 meses", "8 engine unit tests + 144-month invariants")}</div>
                </div>
                <div className="formula">
                  <div className="fk">{pick("Demonstração", "Demo")}</div>
                  <div className="fv">{pick("sem login, read-only, dados fictícios", "no login, read-only, fictional data")}</div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
