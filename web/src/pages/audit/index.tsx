import { AppShell } from "@/components/app-shell";
import { useApi } from "@/hooks/use-api";
import { demoApi } from "@/services/demo-api";

export function AuditPage() {
  const { data, error, loading } = useApi(() => demoApi.audit(), []);

  return (
    <AppShell active="audit">
      <div className="container page">
        <div className="page-head">
          <div>
            <span className="eyebrow">Prova, não promessa</span>
            <h1>Auditoria da conta</h1>
            <p className="sub">
              A identidade contábil é verificada em todos os meses de todas as carteiras. Se a soma das partes não
              fechar, o build falha.
            </p>
          </div>
          {data && (
            <span className={`pill ${data.totals.failed === 0 ? "pill--green" : "pill--coral"}`}>
              {data.totals.failed === 0 ? "✓ Tudo reconcilia" : `⚠ ${data.totals.failed} falhas`}
            </span>
          )}
        </div>

        {loading && !data && <div className="card empty">Rodando a conferência…</div>}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>Não consegui carregar a auditoria</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg">
            <section className="stat-grid">
              <div className="big-stat">
                <div className="k">Carteiras</div>
                <div className="v">{data.totals.portfolios}</div>
                <div className="d">3 perfis detalhados + 9 sintéticos</div>
              </div>
              <div className="big-stat">
                <div className="k">Meses verificados</div>
                <div className="v">{data.totals.months}</div>
                <div className="d">12 meses × 12 carteiras</div>
              </div>
              <div className="big-stat">
                <div className="k">Reconciliados</div>
                <div className="v positive">{data.totals.reconciled}</div>
                <div className="d">diferença máxima tolerada: R$ 0,05</div>
              </div>
              <div className="big-stat">
                <div className="k">Falhas</div>
                <div className={`v ${data.totals.failed === 0 ? "positive" : "negative"}`}>{data.totals.failed}</div>
                <div className="d">qualquer falha quebra o CI</div>
              </div>
            </section>

            <section className="card">
              <span className="eyebrow">A equação</span>
              <h2 style={{ fontSize: "1.35rem", marginTop: 6 }}>A soma das partes tem que fechar</h2>
              <div className="formula-grid" style={{ marginTop: 14 }}>
                <div className="formula">
                  <div className="fk">Identidade contábil</div>
                  <div className="fv">{data.formulas.identity}</div>
                </div>
                <div className="formula">
                  <div className="fk">Efeito do fundo</div>
                  <div className="fv">{data.formulas.asset}</div>
                </div>
                <div className="formula">
                  <div className="fk">Efeito do dólar</div>
                  <div className="fv">{data.formulas.fx}</div>
                </div>
                <div className="formula">
                  <div className="fk">Efeito combinado</div>
                  <div className="fv">{data.formulas.interaction}</div>
                </div>
                <div className="formula">
                  <div className="fk">Retorno ponderado</div>
                  <div className="fv">{data.formulas.return}</div>
                </div>
                <div className="formula">
                  <div className="fk">Arredondamento</div>
                  <div className="fv">Decimal, 6 casas para cotas/NAV/câmbio; 2 casas para BRL/USD; resíduo explícito na interação.</div>
                </div>
              </div>
            </section>

            <section className="card">
              <div className="table-title">
                <div>
                  <span className="eyebrow">Relatório</span>
                  <h2>Por carteira</h2>
                </div>
                <span className="small muted">checksum do último mês</span>
              </div>
              <div className="table-wrap">
                <table className="data">
                  <caption className="sr-only">Reconciliação mensal por carteira</caption>
                  <thead>
                    <tr>
                      <th scope="col">Investidor</th>
                      <th scope="col">Agência</th>
                      <th scope="col">Assessor</th>
                      <th scope="col" className="num">Meses</th>
                      <th scope="col" className="num">Fecham</th>
                      <th scope="col">Status</th>
                      <th scope="col">Checksum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.portfolios.map((row) => (
                      <tr key={row.portfolioId}>
                        <td><strong>{row.investorName}</strong></td>
                        <td className="small muted">{row.agencyName}</td>
                        <td className="small muted">{row.advisorName}</td>
                        <td className="num">{row.months}</td>
                        <td className="num">{row.reconciled}</td>
                        <td>
                          <span className={`flag ${row.failed === 0 ? "flag--ok" : "flag--negative"}`}>
                            {row.failed === 0 ? "reconciliado" : `${row.failed} falhas`}
                          </span>
                        </td>
                        <td className="tiny muted" style={{ fontFamily: "ui-monospace, monospace" }}>
                          {row.lastChecksum.slice(0, 16)}…
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <span className="eyebrow">Como reproduzir</span>
              <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>O mesmo input gera o mesmo checksum</h2>
              <p className="small muted" style={{ marginTop: 8, maxWidth: 780 }}>
                O seed é determinístico: uma série diária fictícia de NAV e USD/BRL, três perfis detalhados e nove
                clientes de carteira. O motor é uma função pura, testada com Jest; o CI roda os testes e falha se a
                identidade contábil de qualquer mês não fechar. O PDF e a tela usam as mesmas linhas citáveis.
              </p>
              <div className="grid-3" style={{ marginTop: 14 }}>
                <div className="formula">
                  <div className="fk">Motor</div>
                  <div className="fv">atribuição FIFO por lote + interação explícita</div>
                </div>
                <div className="formula">
                  <div className="fk">Testes</div>
                  <div className="fv">8 unitários do motor + invariantes de 144 meses</div>
                </div>
                <div className="formula">
                  <div className="fk">Demonstração</div>
                  <div className="fv">sem login, read-only, dados fictícios</div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
