import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AssistantPanel } from "@/components/assistant-panel";
import { useDemo } from "@/contexts/demo-context";
import { useApi } from "@/hooks/use-api";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed } from "@/utils/format";

const MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);

export function AdvisorPage({ mode }: { mode: "advisor" | "manager" }) {
  const { profile } = useDemo();
  const [month, setMonth] = useState("2026-09");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "negative" | "fee">("all");
  const { data, error, loading } = useApi(() => demoApi.advisorOverview(month), [month]);

  const averageFees = data && data.clients.length > 0
    ? data.clients.reduce((acc, client) => acc + Number(client.feesBrl), 0) / data.clients.length
    : 0;
  const isFeeOutlier = (feeBrl: string) => averageFees > 0 && Number(feeBrl) > averageFees * 1.8;

  const filtered = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.clients.filter((client) => {
      const matchesTerm = !term || client.investorName.toLowerCase().includes(term);
      const matchesFilter =
        filter === "all" ||
        (filter === "negative" && Number(client.resultBrl) < 0) ||
        (filter === "fee" && isFeeOutlier(client.feesBrl));
      return matchesTerm && matchesFilter;
    });
  }, [data, search, filter, averageFees]);

  const negativeClients = data ? data.clients.filter((client) => Number(client.resultBrl) < 0) : [];
  const feeOutliers = data ? data.clients.filter((client) => isFeeOutlier(client.feesBrl)) : [];
  const priorityClient = [...negativeClients].sort((a, b) => Number(a.resultBrl) - Number(b.resultBrl))[0];

  const title = mode === "manager" ? "Visão do gestor" : `Carteira da ${profile?.displayName.split(" ")[0] ?? "assessora"}`;
  const subtitle = mode === "manager"
    ? "Todas as agências e assessores da organização · o gestor vê a carteira consolidada"
    : `${profile?.agencyName ?? "Agência"} · só os clientes deste assessor`;

  return (
    <AppShell active={mode}>
      <div className="container page">
        <div className="page-head">
          <div>
            <span className="eyebrow">{mode === "manager" ? "Consolidação" : "Escopo do assessor"}</span>
            <h1>{title}</h1>
            <p className="sub">{subtitle}</p>
          </div>
          <div className="head-tools">
            <div className="select-field">
              <label className="select-field__label" htmlFor="advisor-month">Mês</label>
              <select
                id="advisor-month"
                className="select select--month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              >
                {MONTHS.map((value) => (
                  <option key={value} value={value}>
                    {monthShort(value)}
                  </option>
                ))}
              </select>
            </div>
            <span className="pill pill--green">Escopo por perfil</span>
          </div>
        </div>

        {loading && !data && <div className="card empty">Carregando a carteira…</div>}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>Não consegui carregar a carteira</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg">
            <section className="stat-grid">
              <div className="big-stat">
                <div className="k">Patrimônio consolidado</div>
                <div className="v">{brl(data.totals.closingBrl)}</div>
                <div className="d">{data.totals.clients} clientes em {monthLabel(data.month)}</div>
              </div>
              <div className="big-stat">
                <div className="k">Resultado do mês</div>
                <div className={`v ${Number(data.totals.resultBrl) >= 0 ? "positive" : "negative"}`}>{signed(data.totals.resultBrl)}</div>
                <div className="d">fundo + dólar − taxas</div>
              </div>
              <div className="big-stat">
                <div className="k">Captação e resgates</div>
                <div className="v">{brl(data.totals.contributionsBrl)}</div>
                <div className="d">resgates {brl(data.totals.redemptionsBrl)}</div>
              </div>
              <div className="big-stat">
                <div className="k">Clientes com mês negativo</div>
                <div className={`v ${data.totals.negativeMonths > 0 ? "negative" : "positive"}`}>{data.totals.negativeMonths}</div>
                <div className="d">taxas totais {brl(data.totals.feesBrl)}</div>
              </div>
            </section>

            <div className="advisor-priority">
              <strong>Prioridades do mês.</strong>
              <span>
                {negativeClients.length} clientes com mês negativo e {feeOutliers.length} com taxa fora do padrão.
              </span>
              {priorityClient && (
                <span>
                  Comece por <strong>{priorityClient.investorName}</strong> ({signed(priorityClient.resultBrl)}).
                </span>
              )}
            </div>

            <div className="layout-main-aside">
              <div className="stack-lg">
                <section className="card">
                  <div className="table-title">
                    <div>
                      <h2>Clientes</h2>
                    </div>
                    <div className="filters">
                      <div className="filter-group" role="group" aria-label="Filtrar clientes">
                        <button
                          type="button"
                          className={`filter-chip ${filter === "all" ? "is-active" : ""}`}
                          aria-pressed={filter === "all"}
                          onClick={() => setFilter("all")}
                        >
                          Todos
                        </button>
                        <button
                          type="button"
                          className={`filter-chip ${filter === "negative" ? "is-active" : ""}`}
                          aria-pressed={filter === "negative"}
                          onClick={() => setFilter("negative")}
                        >
                          Mês negativo
                        </button>
                        <button
                          type="button"
                          className={`filter-chip ${filter === "fee" ? "is-active" : ""}`}
                          aria-pressed={filter === "fee"}
                          onClick={() => setFilter("fee")}
                        >
                          Taxa alta
                        </button>
                      </div>
                      <label className="sr-only" htmlFor="client-search">Buscar cliente</label>
                      <input
                        id="client-search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Buscar cliente"
                      />
                    </div>
                  </div>

                  <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabela de clientes. Deslize ou use as setas para ver resultado, taxas e alertas.">
                    <table className="data">
                      <caption className="sr-only">Clientes, patrimônio, resultado e sinais de atenção</caption>
                      <thead>
                        <tr>
                          <th scope="col">Cliente</th>
                          {mode === "manager" && <th scope="col">Agência</th>}
                          <th scope="col" className="num">Patrimônio</th>
                          <th scope="col" className="num">Resultado</th>
                          <th scope="col" className="num">Taxas</th>
                          <th scope="col">Atenção</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((client) => {
                          const negative = Number(client.resultBrl) < 0;
                          const feeOutlier = isFeeOutlier(client.feesBrl);
                          return (
                            <tr key={client.investorId}>
                              <td>
                                <strong>{client.investorName}</strong>
                                <div className="tiny muted">{client.advisorName}</div>
                              </td>
                              {mode === "manager" && <td className="small muted">{client.agencyName}</td>}
                              <td className="num">{brl(client.closingBrl)}</td>
                              <td className={`num ${negative ? "negative" : "positive"}`}>
                                {signed(client.resultBrl)}
                                <div className="tiny muted">{pct(client.returnPct)}</div>
                              </td>
                              <td className="num">{brl(client.feesBrl)}</td>
                              <td>
                                <div className="row" style={{ gap: 5 }}>
                                  {negative && <span className="flag flag--negative">mês negativo</span>}
                                  {feeOutlier && <span className="flag flag--warn">taxa alta</span>}
                                  {!negative && !feeOutlier && <span className="flag flag--ok">sem alerta</span>}
                                  {!client.reconciled && <span className="flag flag--negative">divergência</span>}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-hint">Deslize a tabela para ver resultado, taxas e alertas.</p>
                  {filtered.length === 0 && <div className="empty">Nenhum cliente encontrado com esses filtros.</div>}
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {mode === "manager"
                      ? "O gestor vê as duas agências. O mesmo endpoint, quando chamado por um assessor, devolve apenas os clientes dele."
                      : "Este perfil só consulta os próprios clientes. Tentar abrir a carteira de outro assessor retorna erro de escopo."}
                  </p>
                </section>

                <div className="grid-2">
                  <section className="card">
                    <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>Agências por captação</h2>
                    <div className="ranking" style={{ marginTop: 14 }}>
                      {data.agencyRanking.map((row, index) => (
                        <div className="ranking-row" key={row.id}>
                          <span className="rank">{index + 1}</span>
                          <div>
                            <div className="ranking-name">{row.name}</div>
                            <div className="ranking-sub">{row.clients} clientes · AUM {brl(row.closingBrl)}</div>
                          </div>
                          <div className="ranking-value">
                            {brl(row.contributionsBrl)}
                            <div className="tiny muted">captação</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="card">
                    <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>Assessores por captação</h2>
                    <div className="ranking" style={{ marginTop: 14 }}>
                      {data.advisorRanking.map((row, index) => (
                        <div className="ranking-row" key={row.id}>
                          <span className="rank">{index + 1}</span>
                          <div>
                            <div className="ranking-name">{row.name}</div>
                            <div className="ranking-sub">{row.clients} clientes · AUM {brl(row.closingBrl)}</div>
                          </div>
                          <div className="ranking-value">
                            {brl(row.contributionsBrl)}
                            <div className="tiny muted">captação</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>

              <aside className="aside-sticky">
                <AssistantPanel mode="advisor" month={data.month} />
              </aside>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
