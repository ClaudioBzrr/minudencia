import { useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AssistantDrawer } from "@/components/assistant-drawer";
import { CountUp } from "@/components/count-up";
import { PageSkeleton, RefreshBar } from "@/components/page-skeleton";
import { useDemo } from "@/contexts/demo-context";
import { useApi } from "@/hooks/use-api";
import { useI18n } from "@/i18n";
import { demoApi } from "@/services/demo-api";
import { brl, monthLabel, monthShort, pct, signed } from "@/utils/format";

const MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);

export function AdvisorPage({ mode }: { mode: "advisor" | "manager" }) {
  const { profile } = useDemo();
  const { locale, pick } = useI18n();
  const [month, setMonth] = useState("2026-09");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "negative" | "fee">("all");
  const searchRef = useRef<HTMLInputElement>(null);
  const { data, error, loading } = useApi(() => demoApi.advisorOverview(month, locale), [month, locale]);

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

  const firstName = profile?.displayName.split(" ")[0] ?? pick("assessora", "advisor");
  const title = mode === "manager"
    ? pick("Visão do gestor", "Manager view")
    : locale === "en"
      ? `${firstName}'s portfolio`
      : `Carteira da ${firstName}`;
  const subtitle = mode === "manager"
    ? pick(
        "Todas as agências e assessores da organização · o gestor vê a carteira consolidada",
        "All agencies and advisors in the organization · the manager sees the consolidated portfolio",
      )
    : `${profile?.agencyName ?? pick("Agência", "Agency")} · ${pick("só os clientes deste assessor", "only this advisor's clients")}`;

  return (
    <AppShell active={mode}>
      <div className="container page" aria-busy={loading}>
        <div className="page-head">
          <div>
            <span className="eyebrow">{mode === "manager" ? pick("Consolidação", "Consolidation") : pick("Escopo do assessor", "Advisor scope")}</span>
            <h1>{title}</h1>
            <p className="sub">{subtitle}</p>
          </div>
          <div className="head-tools">
            <div className="select-field">
              <label className="select-field__label" htmlFor="advisor-month">{pick("Mês", "Month")}</label>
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
            <span className="pill pill--green">{pick("Escopo por perfil", "Scope by profile")}</span>
          </div>
        </div>

        {loading && data && (
          <RefreshBar label={pick("Atualizando a carteira…", "Updating the portfolio…")} />
        )}
        {loading && !data && (
          <PageSkeleton label={pick("Carregando a carteira…", "Loading the portfolio…")} />
        )}
        {error && (
          <div className="card" role="alert">
            <h2 style={{ fontSize: "1.2rem" }}>{pick("Não consegui carregar a carteira", "Could not load the portfolio")}</h2>
            <p className="muted small" style={{ marginTop: 6 }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="stack-lg data-transition" key={data.month}>
            <section className="stat-grid stat-grid--advisor">
              <div className="big-stat">
                <div className="k">{pick("Patrimônio consolidado", "Consolidated assets")}</div>
                <CountUp className="v" value={Number(data.totals.closingBrl)} format="brl" />
                <div className="d">{data.totals.clients} {pick("clientes em", "clients in")} {monthLabel(data.month)}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Resultado do mês", "Monthly result")}</div>
                <CountUp
                  className={`v ${Number(data.totals.resultBrl) >= 0 ? "positive" : "negative"}`}
                  value={Number(data.totals.resultBrl)}
                  format="signed"
                />
                <div className="d">{pick("fundo + dólar − taxas", "fund + dollar − fees")}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Captação e resgates", "Contributions and redemptions")}</div>
                <CountUp className="v" value={Number(data.totals.contributionsBrl)} format="brl" />
                <div className="d">{pick("resgates", "redemptions")} {brl(data.totals.redemptionsBrl)}</div>
              </div>
              <div className="big-stat">
                <div className="k">{pick("Clientes com mês negativo", "Clients with a negative month")}</div>
                <CountUp
                  className={`v ${data.totals.negativeMonths > 0 ? "negative" : "positive"}`}
                  value={data.totals.negativeMonths}
                  format="int"
                />
                <div className="d">{pick("taxas totais", "total fees")} {brl(data.totals.feesBrl)}</div>
              </div>
            </section>

            <div className="advisor-priority">
              <strong>{pick("Prioridades do mês.", "This month's priorities.")}</strong>
              <span>
                {locale === "en"
                  ? `${negativeClients.length} clients with a negative month and ${feeOutliers.length} with fees above the norm.`
                  : `${negativeClients.length} clientes com mês negativo e ${feeOutliers.length} com taxa fora do padrão.`}
              </span>
              {priorityClient && (
                <span>
                  {pick("Comece por", "Start with")} <strong>{priorityClient.investorName}</strong> ({signed(priorityClient.resultBrl)}).
                </span>
              )}
            </div>

            <section className="card card--advisor-table">
                  <div className="table-title">
                    <div className="table-title__head">
                      <h2>{pick("Clientes", "Clients")}</h2>
                      <span className="table-title__count" aria-live="polite" aria-atomic="true">
                        <strong>{filtered.length}</strong>{" "}
                        {filtered.length === 1 ? pick("cliente", "client") : pick("clientes", "clients")}
                      </span>
                    </div>
                    <div className="filters">
                      <div className="filter-group" role="group" aria-label={pick("Filtrar clientes", "Filter clients")}>
                        <button
                          type="button"
                          className={`filter-chip ${filter === "all" ? "is-active" : ""}`}
                          aria-pressed={filter === "all"}
                          onClick={() => setFilter("all")}
                        >
                          {pick("Todos", "All")}
                        </button>
                        <button
                          type="button"
                          className={`filter-chip ${filter === "negative" ? "is-active" : ""}`}
                          aria-pressed={filter === "negative"}
                          onClick={() => setFilter("negative")}
                        >
                          {pick("Mês negativo", "Negative month")}
                        </button>
                        <button
                          type="button"
                          className={`filter-chip ${filter === "fee" ? "is-active" : ""}`}
                          aria-pressed={filter === "fee"}
                          onClick={() => setFilter("fee")}
                        >
                          {pick("Taxa alta", "High fee")}
                        </button>
                      </div>
                      <div className="search-field">
                        <label className="sr-only" htmlFor="client-search">{pick("Buscar cliente", "Search client")}</label>
                        <input
                          ref={searchRef}
                          id="client-search"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder={pick("Buscar cliente", "Search client")}
                          enterKeyHint="search"
                        />
                        {search && (
                          <button
                            type="button"
                            className="search-clear"
                            aria-label={pick("Limpar busca", "Clear search")}
                            onClick={() => {
                              setSearch("");
                              searchRef.current?.focus();
                            }}
                          >
                            <span aria-hidden="true">×</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="table-wrap table-wrap--cards table-wrap--advisor" tabIndex={0} role="region" aria-label={pick("Tabela de clientes.", "Clients table.")}>
                    <table className="data">
                      <caption className="sr-only">{pick("Clientes, patrimônio, resultado e sinais de atenção", "Clients, assets, results and attention signals")}</caption>
                      <thead>
                        <tr>
                          <th scope="col">{pick("Cliente", "Client")}</th>
                          {mode === "manager" && <th scope="col">{pick("Agência", "Agency")}</th>}
                          <th scope="col" className="num">{pick("Patrimônio", "Assets")}</th>
                          <th scope="col" className="num">{pick("Resultado", "Result")}</th>
                          <th scope="col" className="num">{pick("Taxas", "Fees")}</th>
                          <th scope="col">{pick("Atenção", "Attention")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((client) => {
                          const negative = Number(client.resultBrl) < 0;
                          const feeOutlier = isFeeOutlier(client.feesBrl);
                          return (
                            <tr key={client.investorId}>
                              <td data-label={pick("Cliente", "Client")}>
                                <strong>{client.investorName}</strong>
                                <div className="tiny muted">{client.advisorName}</div>
                              </td>
                              {mode === "manager" && <td className="small muted" data-label={pick("Agência", "Agency")}>{client.agencyName}</td>}
                              <td className="num" data-label={pick("Patrimônio", "Assets")}>{brl(client.closingBrl)}</td>
                              <td className={`num ${negative ? "negative" : "positive"}`} data-label={pick("Resultado", "Result")}>
                                {signed(client.resultBrl)}
                                <div className="tiny muted">{pct(client.returnPct)}</div>
                              </td>
                              <td className="num" data-label={pick("Taxas", "Fees")}>{brl(client.feesBrl)}</td>
                              <td data-label={pick("Atenção", "Attention")}>
                                <div className="row" style={{ gap: 5 }}>
                                  {negative && <span className="flag flag--negative">{pick("mês negativo", "negative month")}</span>}
                                  {feeOutlier && <span className="flag flag--warn">{pick("taxa alta", "high fee")}</span>}
                                  {!negative && !feeOutlier && <span className="flag flag--ok">{pick("sem alerta", "no alerts")}</span>}
                                  {!client.reconciled && <span className="flag flag--negative">{pick("divergência", "mismatch")}</span>}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-hint">{pick("Deslize a tabela para ver resultado, taxas e alertas.", "Swipe the table to see results, fees and alerts.")}</p>
                  {filtered.length === 0 && <div className="empty">{pick("Nenhum cliente encontrado com esses filtros.", "No clients found with these filters.")}</div>}
                  <p className="small muted" style={{ marginTop: 10 }}>
                    {mode === "manager"
                      ? pick(
                          "O gestor vê as duas agências. O mesmo endpoint, quando chamado por um assessor, devolve apenas os clientes dele.",
                          "The manager sees both agencies. The same endpoint, when called by an advisor, returns only that advisor's clients.",
                        )
                      : pick(
                          "Este perfil só consulta os próprios clientes. Tentar abrir a carteira de outro assessor retorna erro de escopo.",
                          "This profile only queries its own clients. Trying to open another advisor's portfolio returns a scope error.",
                        )}
                  </p>
                </section>

                <div className="grid-2">
                  <section className="card">
                    <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>{pick("Agências por captação", "Agencies by contributions")}</h2>
                    <div className="ranking" style={{ marginTop: 14 }}>
                      {data.agencyRanking.map((row, index) => (
                        <div className="ranking-row" key={row.id}>
                          <span className="rank">{index + 1}</span>
                          <div>
                            <div className="ranking-name">{row.name}</div>
                            <div className="ranking-sub">{row.clients} {pick("clientes", "clients")} · AUM {brl(row.closingBrl)}</div>
                          </div>
                          <div className="ranking-value">
                            {brl(row.contributionsBrl)}
                            <div className="tiny muted">{pick("captação", "contributions")}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="card">
                    <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>{pick("Assessores por captação", "Advisors by contributions")}</h2>
                    <div className="ranking" style={{ marginTop: 14 }}>
                      {data.advisorRanking.map((row, index) => (
                        <div className="ranking-row" key={row.id}>
                          <span className="rank">{index + 1}</span>
                          <div>
                            <div className="ranking-name">{row.name}</div>
                            <div className="ranking-sub">{row.clients} {pick("clientes", "clients")} · AUM {brl(row.closingBrl)}</div>
                          </div>
                          <div className="ranking-value">
                            {brl(row.contributionsBrl)}
                            <div className="tiny muted">{pick("captação", "contributions")}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
          </div>
        )}
        {data && <AssistantDrawer mode="advisor" month={month} />}
      </div>
    </AppShell>
  );
}
