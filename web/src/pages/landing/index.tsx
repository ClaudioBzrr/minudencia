import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDemo } from "@/contexts/demo-context";
import { LanguageSwitch, useI18n, type Locale } from "@/i18n";
import { brl, pct, signed, usd } from "@/utils/format";

const MAIN_ROLES = (locale: Locale) => [
  {
    key: "marina",
    tag: locale === "en" ? "Investor" : "Investidor",
    title: locale === "en" ? "Marina, 34" : "Marina, 34",
    text:
      locale === "en"
        ? "Contributes every month and wants to understand why the balance rose while the result was negative in September."
        : "Aporta todo mês e quer entender por que o saldo subiu, mas o resultado foi negativo em setembro.",
    action: locale === "en" ? "View Marina's statement" : "Ver o extrato da Marina",
  },
  {
    key: "ana",
    tag: locale === "en" ? "Advisor" : "Assessor",
    title: "Ana, Aurora",
    text:
      locale === "en"
        ? "Seven clients, one negative month and one fee outside the standard. She needs to find it before the client calls."
        : "Sete clientes, um mês negativo e uma taxa fora do padrão. Precisa achar isso antes do cliente ligar.",
    action: locale === "en" ? "Enter as advisor" : "Entrar como assessora",
  },
  {
    key: "carla",
    tag: locale === "en" ? "Manager" : "Gestor",
    title: locale === "en" ? "Carla, manager" : "Carla, gestora",
    text:
      locale === "en"
        ? "Two agencies, 12 clients and one question that will not go away: which one raised the most in September?"
        : "Duas agências, 12 clientes e a pergunta que não sai: qual captou mais em setembro?",
    action: locale === "en" ? "Enter as manager" : "Entrar como gestora",
  },
];

const SECONDARY = (locale: Locale) =>
  [
    ["rafael", locale === "en" ? "Rafael, large contribution" : "Rafael, aporte alto"],
    ["lucia", locale === "en" ? "Lúcia, monthly redemptions" : "Lúcia, resgates mensais"],
    ["bruno", locale === "en" ? "Bruno, another agency" : "Bruno, outra agência"],
  ] as const;

const HERO_WATERFALL = (locale: Locale) => [
  { label: locale === "en" ? "Fund" : "Fundo", value: "1995.24", width: 100 },
  { label: locale === "en" ? "Dollar" : "Dólar", value: "201.88", width: 18 },
  { label: locale === "en" ? "Fees" : "Taxas", value: "-27.60", width: 6 },
  { label: locale === "en" ? "Combined" : "Combinado", value: "11.09", width: 3 },
];

export function LandingPage() {
  const { enter, profile } = useDemo();
  const { locale, pick } = useI18n();
  const navigate = useNavigate();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const landingRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = landingRef.current;
    if (!root || !("IntersectionObserver" in window)) return;

    const elements = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    root.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -48px" },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const roles = MAIN_ROLES(locale);
  const secondary = SECONDARY(locale);
  const waterfall = HERO_WATERFALL(locale);

  const start = async (key: string) => {
    setError(null);
    setLoadingKey(key);
    try {
      const next = await enter(key);
      navigate(next.role === "advisor" ? "/assessor" : next.role === "manager" ? "/gestor" : "/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : pick("Não foi possível abrir a demonstração.", "Could not open the demo."));
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="landing" ref={landingRef}>
      <header className="landing-nav">
        <a className="skip-link" href="#top">
          {pick("Ir para o conteúdo", "Skip to content")}
        </a>
        <div className="container landing-nav__inner">
          <Link to="/" className="brand">
            <img
              className="brand-mark"
              src="/logo-mark.svg"
              alt=""
              aria-hidden="true"
              width="36"
              height="36"
            />
            <span>
              <span className="brand-name">Minudência</span>
              <span className="brand-sub">
                {pick("Hacklab Glina 2026 · Desafio 3", "Hacklab Glina 2026 · Challenge 3")}
              </span>
            </span>
          </Link>
          <nav className="landing-nav__links" aria-label={pick("Seções da página", "Page sections")}>
            <a href="#como-funciona">{pick("Como funciona", "How it works")}</a>
            <a href="#atribuicao">{pick("A conta", "The math")}</a>
            <a href="#prova">{pick("Prova", "Proof")}</a>
            <a href="#perfis">{pick("Perfis", "Profiles")}</a>
          </nav>
          <LanguageSwitch />
          <span className="demo-badge">{pick("Dados fictícios", "Fictional data")}</span>
        </div>
      </header>

      <main id="top" tabIndex={-1}>
        <section className="hero hero--landing container">
          <div className="hero-main">
            <div className="hero-copy hero-enter">
              <span className="eyebrow">
                {pick("Transparência para quem investe fora do país", "Clarity for investors abroad")}
              </span>
              <h1>
                {pick("Extrato de investimento, ", "Investment statements, ")}
                <em>{pick("explicado.", "explained.")}</em>
              </h1>
              <p className="hero-lead">
                {pick(
                  "Para quem investe fora do país e quer saber, sem planilha, se ganhou ou perdeu — e por quê. Em 30 segundos, com cada número ligado à linha do extrato.",
                  "For investors abroad who want to know, without a spreadsheet, whether they gained or lost — and why. In 30 seconds, with every number tied to the statement line behind it.",
                )}
              </p>
              <div className="hero-actions">
                <button className="button" onClick={() => void start("marina")} disabled={loadingKey !== null}>
                  {loadingKey === "marina" ? pick("Abrindo…", "Opening…") : pick("Ver o extrato da Marina", "View Marina's statement")}
                </button>
                <button className="button button--ghost" onClick={() => void start("ana")} disabled={loadingKey !== null}>
                  {loadingKey === "ana" ? pick("Abrindo…", "Opening…") : pick("Entrar como assessora", "Enter as advisor")}
                </button>
              </div>
              <p className="hero-note">
                {pick("Sem login. Dados fictícios. 12 meses de histórico.", "No login. Fictional data. 12 months of history.")}
              </p>
              {error && <p className="negative small" style={{ marginTop: 10 }}>{error}</p>}
              {profile && (
                <p className="small muted" style={{ marginTop: 10 }}>
                  {pick("Você já está como", "You are already signed in as")} <strong>{profile.displayName}</strong>.{" "}
                  <Link to={profile.role === "advisor" ? "/assessor" : profile.role === "manager" ? "/gestor" : "/app"}>
                    {pick("Continuar", "Continue")}
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="hero-app hero-enter hero-enter--second">
              <div className="app-preview">
                <div className="app-preview__bar">
                  <span className="app-preview__dots" aria-hidden="true"><i /><i /><i /></span>
                  <span className="app-preview__title">
                    {pick("Extrato · novembro de 2026", "Statement · November 2026")}
                  </span>
                  <span className="app-preview__status">{pick("Conferido", "Reconciled")}</span>
                </div>
                <div className="app-preview__body">
                  <div className="app-preview__head">
                    <div>
                      <div className="app-preview__label">{pick("Patrimônio em reais", "Portfolio value in BRL")}</div>
                      <div className="app-preview__value">{brl("38675.67")}</div>
                      <div className="app-preview__sub">
                        {usd("7819.47")} · +{pct("6.0")} {pick("no mês", "for the month")}
                      </div>
                    </div>
                    <div className="app-preview__delta">
                      <span>{pick("Variação", "Change")}</span>
                      <strong>{signed("4180.61")}</strong>
                    </div>
                  </div>

                  <div className="app-preview__split">
                    <div>
                      <span>{pick("Aporte do mês", "Contribution for the month")}</span>
                      <strong>{brl("2000")}</strong>
                    </div>
                    <div>
                      <span>{pick("Resultado do investimento", "Investment result")}</span>
                      <strong className="positive">{signed("2180.61")}</strong>
                    </div>
                  </div>

                  <div className="app-preview__waterfall">
                    <div className="app-preview__section-label">{pick("De onde veio o resultado", "Where the result came from")}</div>
                    {waterfall.map((row) => {
                      const positive = Number(row.value) >= 0;
                      return (
                        <div className="app-preview__row" key={row.label}>
                          <span>{row.label}</span>
                          <span className="app-preview__track" aria-hidden="true">
                            <span
                              className={positive ? "app-preview__bar-fill" : "app-preview__bar-fill app-preview__bar-fill--negative"}
                              style={{ width: `${row.width}%` }}
                            />
                          </span>
                          <strong className={positive ? "positive" : "negative"}>{signed(row.value)}</strong>
                        </div>
                      );
                    })}
                  </div>

                  <div className="app-preview__citation">
                    <span className="app-preview__citation-mark" aria-hidden="true">↳</span>
                    <span>
                      <strong>{pick("Fonte:", "Source:")}</strong>{" "}
                      {pick(
                        "extrato nov/2026 · linha 4 · variação do valor da cota",
                        "statement Nov/2026 · line 4 · change in unit value",
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="hero-facts">
            <span>{pick("Fundo, dólar e taxas separados", "Fund, dollar and fees separated")}</span>
            <span>{pick("Cada número com linha de origem", "Every number with its source line")}</span>
            <span>{pick("PDF e tela na mesma fonte", "PDF and screen from the same source")}</span>
          </div>
        </section>

        <section className="section container" id="como-funciona">
          <div className="section-head" data-reveal>
            <h2>{pick("As três perguntas do extrato.", "The three questions behind a statement.")}</h2>
            <p className="section-lead">
              {pick(
                "Quanto tenho, o que mudou e por quê. O resumo responde na primeira dobra; o detalhe fica a um clique.",
                "How much I have, what changed and why. The summary answers above the fold; the detail is one click away.",
              )}
            </p>
          </div>

          <div className="question-grid">
            <article className="question" data-reveal>
              <div className="question__num">01</div>
              <h3>{pick("Quanto tenho", "How much I have")}</h3>
              <p>{pick("Patrimônio em reais e em dólares, com o saldo de cada mês.", "Portfolio value in BRL and USD, with each month's balance.")}</p>
              <div className="question__ui">
                <span className="question__label">{pick("Saldo em novembro", "Balance in November")}</span>
                <strong className="question__value">{brl("38675.67")}</strong>
                <span className="tiny muted">{usd("7819.47")}</span>
              </div>
            </article>

            <article className="question" data-reveal data-reveal-delay="1">
              <div className="question__num">02</div>
              <h3>{pick("O que mudou", "What changed")}</h3>
              <p>{pick("A variação do mês separada do que foi aporte e do que foi resultado.", "The month's change separated from contributions and from the investment result.")}</p>
              <div className="question__ui">
                <div className="question__pair">
                  <span>{pick("Aporte", "Contribution")}</span>
                  <strong>{brl("2000")}</strong>
                </div>
                <div className="question__pair">
                  <span>{pick("Resultado", "Result")}</span>
                  <strong className="positive">{signed("2180.61")}</strong>
                </div>
              </div>
            </article>

            <article className="question" data-reveal data-reveal-delay="2">
              <div className="question__num">03</div>
              <h3>{pick("Por quê", "Why")}</h3>
              <p>{pick("Fundo, dólar, taxas e efeito combinado. Cada barra abre a linha que a originou.", "Fund, dollar, fees and the combined effect. Each bar opens the line behind it.")}</p>
              <div className="question__ui question__ui--bars">
                {waterfall.slice(0, 3).map((row) => (
                  <div className="question__bar" key={row.label}>
                    <span>{row.label}</span>
                    <span className="question__bar-track">
                      <span
                        className={Number(row.value) >= 0 ? "question__bar-fill" : "question__bar-fill question__bar-fill--negative"}
                        style={{ width: `${row.width}%` }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="band-dark" id="atribuicao">
          <div className="container band-dark__inner">
            <div className="band-dark__copy" data-reveal>
              <h2>{pick("Fundo, dólar e taxas. Cada um no seu lugar.", "Fund, dollar and fees. Each in its place.")}</h2>
              <p>
                {pick(
                  "A soma dos quatro componentes fecha o resultado do mês. Sem resíduo escondido, sem número que não bate. O mesmo motor gera o extrato, o PDF e a carteira do assessor.",
                  "The four components add up to the month's result. No hidden residual, no number that does not reconcile. The same engine powers the statement, the PDF and the advisor portfolio.",
                )}
              </p>
              <div className="band-formula" aria-label={pick("Identidade contábil", "Accounting identity")}>
                <span>{pick("fechamento", "closing")}</span>
                <span>{pick("= abertura + aportes − resgates − taxas", "= opening + contributions − redemptions − fees")}</span>
                <span>{pick("+ fundo + dólar + combinado", "+ fund + dollar + combined")}</span>
              </div>
            </div>

            <div className="band-dark__panel" data-reveal data-reveal-delay="2">
              <div className="band-dark__panel-head">
                <span>{pick("Atribuição · novembro de 2026", "Attribution · November 2026")}</span>
                <span className="band-dark__badge">{pick("Fecha", "Reconciles")}</span>
              </div>
              {waterfall.map((row) => {
                const positive = Number(row.value) >= 0;
                return (
                  <div className="band-dark__row" key={row.label}>
                    <span>{row.label}</span>
                    <span className="band-dark__track" aria-hidden="true">
                      <span
                        className={positive ? "band-dark__bar" : "band-dark__bar band-dark__bar--negative"}
                        style={{ width: `${row.width}%` }}
                      />
                    </span>
                    <strong className={positive ? "band-dark__positive" : "band-dark__negative"}>{signed(row.value)}</strong>
                  </div>
                );
              })}
              <div className="band-dark__total">
                <span>{pick("Resultado do mês", "Result for the month")}</span>
                <strong>{signed("2180.61")}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="section container" id="assistente">
          <div className="split-2">
            <div className="split-2__copy" data-reveal>
              <h2>{pick("Conversa com o extrato.", "A conversation with the statement.")}</h2>
              <p>
                {pick(
                  "A resposta cita a linha que a sustenta. Se a pergunta pede recomendação, previsão ou foge dos dados, o assistente se recusa a responder.",
                  "The answer cites the line behind it. If the question asks for advice, a forecast or falls outside the data, the assistant refuses to answer.",
                )}
              </p>
              <ul className="plain-list">
                <li>{pick("“Quanto paguei de taxa este ano?”", "“How much did I pay in fees this year?”")}</li>
                <li>{pick("“Por que setembro foi negativo?”", "“Why was September negative?”")}</li>
                <li>{pick("“Quanto veio do dólar?”", "“How much came from the dollar?”")}</li>
              </ul>
            </div>

            <div className="chat-demo" data-reveal data-reveal-delay="2" aria-label={pick("Exemplo de conversa com o assistente", "Example conversation with the assistant")}>
              <div className="chat-demo__head">
                <span className="chat-demo__identity">
                  <img
                    src="/assets/lina/lina-rosto.png"
                    alt=""
                    aria-hidden="true"
                    width="36"
                    height="36"
                  />
                  <span>Lina · {pick("Pergunte ao extrato", "Ask the statement")}</span>
                </span>
                <span className="pill pill--green">{pick("Com fonte", "With sources")}</span>
              </div>
              <div className="chat-demo__body">
                <div className="msg msg--user">{pick("Quanto paguei de taxa este ano?", "How much did I pay in fees this year?")}</div>
                <div className="msg msg--assistant">
                  <img
                    className="msg-avatar"
                    src="/assets/lina/lina-explicando.png"
                    alt=""
                    aria-hidden="true"
                    width="36"
                    height="48"
                  />
                  <p>
                    {pick(
                      "Você pagou R$ 268,95 em taxas em 2026. As taxas são um custo explícito e já estão separadas do efeito do fundo e do dólar no seu resultado.",
                      "You paid R$ 268.95 in fees in 2026. Fees are an explicit cost and are already separated from the fund and dollar effects in your result.",
                    )}
                  </p>
                  <div className="msg-citations">
                    <span className="citation">
                      <span>
                        <span className="cit-label">{pick("Extrato nov/2026 · linha 3", "Statement Nov/2026 · line 3")}</span>
                        <span className="cit-desc"> · {pick("taxa da estrutura", "structure fee")}</span>
                      </span>
                      <span className="tabular">{brl("30.94")}</span>
                    </span>
                    <span className="citation">
                      <span>
                        <span className="cit-label">{pick("Extrato set/2026 · linha 3", "Statement Sep/2026 · line 3")}</span>
                        <span className="cit-desc"> · {pick("taxa da estrutura", "structure fee")}</span>
                      </span>
                      <span className="tabular">{brl("25.27")}</span>
                    </span>
                  </div>
                </div>
                <div className="msg msg--user">
                  {pick("Devo investir tudo em dólar?", "Should I invest everything in dollars?")}
                </div>
                <div className="msg msg--assistant msg--refused">
                  <img
                    className="msg-avatar"
                    src="/assets/lina/lina-alerta.png"
                    alt=""
                    aria-hidden="true"
                    width="36"
                    height="48"
                  />
                  <p>
                    {pick(
                      "Não posso dar recomendação de investimento nem previsão de mercado. Posso explicar o que aconteceu no seu extrato e de onde veio cada número.",
                      "I cannot give investment recommendations or market forecasts. I can explain what happened in your statement and where each number came from.",
                    )}
                  </p>
                </div>
              </div>
              <div className="chat-demo__foot">
                {pick("O assistente não decide por você. Ele mostra a conta.", "The assistant does not decide for you. It shows the math.")}
              </div>
            </div>
          </div>
        </section>

        <section className="section container" id="assessor">
          <div className="split-2 split-2--reverse">
            <div className="advisor-demo" data-reveal aria-label={pick("Exemplo de carteira do assessor", "Example advisor portfolio")}>
              <div className="advisor-demo__head">
                <div>
                  <span className="advisor-demo__label">
                    {pick("Carteira · setembro de 2026", "Portfolio · September 2026")}
                  </span>
                  <strong>{pick("7 clientes · Aurora", "7 clients · Aurora")}</strong>
                </div>
                <span className="pill pill--coral">
                  {pick("7 com mês negativo", "7 with a negative month")}
                </span>
              </div>
              <div className="advisor-demo__row advisor-demo__row--head">
                <span>{pick("Cliente", "Client")}</span>
                <span>{pick("Resultado", "Result")}</span>
                <span>{pick("Sinal", "Signal")}</span>
              </div>
              {[
                ["Alice Tavares", "-4171.70", pick("mês negativo", "negative month")],
                ["Rafael Menezes", "-3310.35", pick("mês negativo · taxa alta", "negative month · high fee")],
                ["Marina Costa", "-1318.20", pick("mês negativo", "negative month")],
              ].map(([name, value, flag]) => (
                <div className="advisor-demo__row" key={name}>
                  <span>{name}</span>
                  <strong className="negative">{signed(value)}</strong>
                  <span className="flag flag--negative">{flag}</span>
                </div>
              ))}
              <div className="advisor-demo__foot">
                {pick(
                  "O assessor vê só os próprios clientes. O gestor vê as duas agências.",
                  "Advisors see only their own clients. Managers see both agencies.",
                )}
              </div>
            </div>

            <div className="split-2__copy" data-reveal>
              <h2>{pick("O mês da carteira em uma tela.", "The portfolio's month on one screen.")}</h2>
              <p>
                {pick(
                  "Quem teve mês negativo, quem pagou taxa fora do padrão e qual agência captou mais. O mesmo motor, com escopo por perfil.",
                  "Who had a negative month, who paid an above-standard fee and which agency raised the most. The same engine, scoped by role.",
                )}
              </p>
              <button className="button button--ghost" onClick={() => void start("ana")} disabled={loadingKey !== null}>
                {loadingKey === "ana" ? pick("Abrindo…", "Opening…") : pick("Entrar como assessora", "Enter as advisor")}
              </button>
            </div>
          </div>
        </section>

        <section className="section container" id="prova">
          <div className="proof-band">
            <div className="proof-band__copy" data-reveal>
              <h2>{pick("144 meses que fecham.", "144 months that reconcile.")}</h2>
              <p>
                {pick(
                  "Doze carteiras, doze meses cada. Nenhuma diferença acima de R$ 0,01 passou pelo CI. O mesmo código de verificação aparece na tela, no PDF e na auditoria.",
                  "Twelve portfolios, twelve months each. No difference above R$ 0.01 passed CI. The same verification code appears on screen, in the PDF and in the audit.",
                )}
              </p>
            </div>
            <div className="proof-stamp" data-reveal data-reveal-delay="2">
              <span className="proof-stamp__value">144/144</span>
              <span className="proof-stamp__label">
                {pick("meses reconciliados na auditoria", "months reconciled in the audit")}
              </span>
            </div>
          </div>
        </section>

        <section className="section container" id="perfis">
          <div className="section-head" data-reveal>
            <h2>{pick("Três perfis para testar.", "Three profiles to try.")}</h2>
            <p className="section-lead">
              {pick(
                "Seis perfis fictícios. O investidor vê a própria carteira; o assessor, só os próprios clientes; o gestor, as duas agências.",
                "Six fictional profiles. Investors see their own portfolio; advisors see only their own clients; managers see both agencies.",
              )}
            </p>
          </div>

          <div className="role-grid">
            {roles.map((role, index) => (
              <article key={role.key} className="role-card" data-reveal data-reveal-delay={index + 1}>
                <span className="role-tag">{role.tag}</span>
                <h3>{role.title}</h3>
                <p>{role.text}</p>
                <button
                  type="button"
                  className="role-card__action"
                  onClick={() => void start(role.key)}
                  disabled={loadingKey !== null}
                >
                  <span>{loadingKey === role.key ? pick("Abrindo…", "Opening…") : role.action}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </article>
            ))}
          </div>

          <div className="secondary-profiles">
            <span className="small muted">{pick("Outros perfis:", "Other profiles:")}</span>
            {secondary.map(([key, label]) => (
              <button key={key} type="button" className="link-button" onClick={() => void start(key)} disabled={loadingKey !== null}>
                {label}
              </button>
            ))}
          </div>

          <div className="landing-disclaimer">
            <strong>{pick("Protótipo independente.", "Independent prototype.")}</strong>{" "}
            {pick(
              "Todos os nomes, valores, cotas, câmbios e documentos são fictícios. Esta é uma proposta para o Hacklab Glina 2026 e não constitui recomendação de investimento, oferta de valores mobiliários ou produto da Glina. O assistente não prevê mercado e não recomenda ativos.",
              "All names, amounts, units, FX rates and documents are fictional. This is a proposal for Hacklab Glina 2026 and does not constitute investment advice, an offer of securities or a Glina product. The assistant does not forecast the market and does not recommend assets.",
            )}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container landing-footer__inner">
          <div>
            <strong>Minudência</strong>
            <span>
              {pick("O extrato que se explica · Hacklab Glina 2026", "The statement that explains itself · Hacklab Glina 2026")}
            </span>
          </div>
          <div className="landing-footer__meta">
            <span>{pick("Dados fictícios", "Fictional data")}</span>
            <span>{pick("Sem recomendação de investimento", "No investment advice")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
