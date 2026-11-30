import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDemo } from "@/contexts/demo-context";
import { brl, signed } from "@/utils/format";

const MAIN_ROLES = [
  {
    key: "marina",
    tag: "Investidor",
    title: "Marina, 34",
    text: "Aporta todo mês e quer entender por que o saldo subiu, mas o resultado foi negativo em setembro.",
    action: "Ver o extrato da Marina",
  },
  {
    key: "ana",
    tag: "Assessor",
    title: "Ana, Aurora",
    text: "Sete clientes, um mês negativo e uma taxa fora do padrão. Precisa achar isso antes do cliente ligar.",
    action: "Entrar como assessora",
  },
  {
    key: "carla",
    tag: "Gestor",
    title: "Carla, gestora",
    text: "Duas agências, 12 clientes e a pergunta que não sai: qual captou mais em setembro?",
    action: "Entrar como gestora",
  },
];

const SECONDARY = [
  ["rafael", "Rafael, aporte alto"],
  ["lucia", "Lúcia, resgates mensais"],
  ["bruno", "Bruno, outra agência"],
] as const;

const HERO_WATERFALL = [
  { label: "Fundo", value: "1995.24", width: 100 },
  { label: "Dólar", value: "201.88", width: 18 },
  { label: "Taxas", value: "-27.60", width: 6 },
  { label: "Combinado", value: "11.09", width: 3 },
];

export function LandingPage() {
  const { enter, profile } = useDemo();
  const navigate = useNavigate();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = async (key: string) => {
    setError(null);
    setLoadingKey(key);
    try {
      const next = await enter(key);
      navigate(next.role === "advisor" ? "/assessor" : next.role === "manager" ? "/gestor" : "/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível abrir a demonstração.");
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="landing">
      <header className="landing-nav">
        <a className="skip-link" href="#top">Ir para o conteúdo</a>
        <div className="container landing-nav__inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span>
              <span className="brand-name">Extrato que se explica</span>
              <span className="brand-sub">Hacklab Glina 2026 · Desafio 3</span>
            </span>
          </Link>
          <nav className="landing-nav__links" aria-label="Seções da página">
            <a href="#como-funciona">Como funciona</a>
            <a href="#atribuicao">A conta</a>
            <a href="#prova">Prova</a>
            <a href="#perfis">Perfis</a>
          </nav>
          <span className="demo-badge">Dados fictícios</span>
        </div>
      </header>

      <main id="top" tabIndex={-1}>
        <section className="hero hero--landing container">
          <div className="hero-main">
            <div className="hero-copy hero-enter">
            <span className="eyebrow">Transparência para quem investe fora do país</span>
            <h1>
              Extrato de investimento, <em>explicado.</em>
            </h1>
            <p className="hero-lead">
              Para quem investe fora do país e quer saber, sem planilha, se ganhou ou perdeu — e por quê.
              Em 30 segundos, com cada número ligado à linha do extrato.
            </p>
            <div className="hero-actions">
              <button className="button" onClick={() => void start("marina")} disabled={loadingKey !== null}>
                {loadingKey === "marina" ? "Abrindo…" : "Ver o extrato da Marina"}
              </button>
              <button className="button button--ghost" onClick={() => void start("ana")} disabled={loadingKey !== null}>
                {loadingKey === "ana" ? "Abrindo…" : "Entrar como assessora"}
              </button>
            </div>
            <p className="hero-note">Sem login. Dados fictícios. 12 meses de histórico.</p>
            {error && <p className="negative small" style={{ marginTop: 10 }}>{error}</p>}
            {profile && (
              <p className="small muted" style={{ marginTop: 10 }}>
                Você já está como <strong>{profile.displayName}</strong>.{" "}
                <Link to={profile.role === "advisor" ? "/assessor" : profile.role === "manager" ? "/gestor" : "/app"}>
                  Continuar
                </Link>
                .
              </p>
            )}
          </div>

          <div className="hero-app hero-enter hero-enter--second">
            <div className="app-preview">
              <div className="app-preview__bar">
                <span className="app-preview__dots" aria-hidden="true"><i /><i /><i /></span>
                <span className="app-preview__title">Extrato · novembro de 2026</span>
                <span className="app-preview__status">Conferido</span>
              </div>
              <div className="app-preview__body">
                <div className="app-preview__head">
                  <div>
                    <div className="app-preview__label">Patrimônio em reais</div>
                    <div className="app-preview__value">{brl("38675.67")}</div>
                    <div className="app-preview__sub">US$ 7.819,47 · +6,0% no mês</div>
                  </div>
                  <div className="app-preview__delta">
                    <span>Variação</span>
                    <strong>{signed("4180.61")}</strong>
                  </div>
                </div>

                <div className="app-preview__split">
                  <div>
                    <span>Aporte do mês</span>
                    <strong>{brl("2000")}</strong>
                  </div>
                  <div>
                    <span>Resultado do investimento</span>
                    <strong className="positive">{signed("2180.61")}</strong>
                  </div>
                </div>

                <div className="app-preview__waterfall">
                  <div className="app-preview__section-label">De onde veio o resultado</div>
                  {HERO_WATERFALL.map((row) => {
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
                    <strong>Fonte:</strong> extrato nov/2026 · linha 4 · variação do valor da cota
                  </span>
                </div>
              </div>
            </div>
          </div>
          </div>

          <div className="hero-facts">
            <span>Fundo, dólar e taxas separados</span>
            <span>Cada número com linha de origem</span>
            <span>PDF e tela na mesma fonte</span>
          </div>
        </section>

        <section className="section container" id="como-funciona">
          <div className="section-head">
            <h2>As três perguntas do extrato.</h2>
            <p className="section-lead">
              Quanto tenho, o que mudou e por quê. O resumo responde na primeira dobra; o detalhe fica a um clique.
            </p>
          </div>

          <div className="question-grid">
            <article className="question">
              <div className="question__num">01</div>
              <h3>Quanto tenho</h3>
              <p>Patrimônio em reais e em dólares, com o saldo de cada mês.</p>
              <div className="question__ui">
                <span className="question__label">Saldo em novembro</span>
                <strong className="question__value">{brl("38675.67")}</strong>
                <span className="tiny muted">US$ 7.819,47</span>
              </div>
            </article>

            <article className="question">
              <div className="question__num">02</div>
              <h3>O que mudou</h3>
              <p>A variação do mês separada do que foi aporte e do que foi resultado.</p>
              <div className="question__ui">
                <div className="question__pair">
                  <span>Aporte</span>
                  <strong>{brl("2000")}</strong>
                </div>
                <div className="question__pair">
                  <span>Resultado</span>
                  <strong className="positive">{signed("2180.61")}</strong>
                </div>
              </div>
            </article>

            <article className="question">
              <div className="question__num">03</div>
              <h3>Por quê</h3>
              <p>Fundo, dólar, taxas e efeito combinado. Cada barra abre a linha que a originou.</p>
              <div className="question__ui question__ui--bars">
                {HERO_WATERFALL.slice(0, 3).map((row) => (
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
            <div className="band-dark__copy">
              <h2>Fundo, dólar e taxas. Cada um no seu lugar.</h2>
              <p>
                A soma dos quatro componentes fecha o resultado do mês. Sem resíduo escondido, sem número que não bate.
                O mesmo motor gera o extrato, o PDF e a carteira do assessor.
              </p>
              <div className="band-formula" aria-label="Identidade contábil">
                <span>fechamento</span>
                <span>= abertura + aportes − resgates − taxas</span>
                <span>+ fundo + dólar + combinado</span>
              </div>
            </div>

            <div className="band-dark__panel">
              <div className="band-dark__panel-head">
                <span>Atribuição · novembro de 2026</span>
                <span className="band-dark__badge">Fecha</span>
              </div>
              {HERO_WATERFALL.map((row) => {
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
                <span>Resultado do mês</span>
                <strong>{signed("2180.61")}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="section container" id="assistente">
          <div className="split-2">
            <div className="split-2__copy">
              <h2>Conversa com o extrato.</h2>
              <p>
                A resposta cita a linha que a sustenta. Se a pergunta pede recomendação, previsão ou foge dos dados,
                o assistente se recusa a responder.
              </p>
              <ul className="plain-list">
                <li>“Quanto paguei de taxa este ano?”</li>
                <li>“Por que setembro foi negativo?”</li>
                <li>“Quanto veio do dólar?”</li>
              </ul>
            </div>

            <div className="chat-demo" aria-label="Exemplo de conversa com o assistente">
              <div className="chat-demo__head">
                <span>Pergunte ao extrato</span>
                <span className="pill pill--green">Com fonte</span>
              </div>
              <div className="chat-demo__body">
                <div className="msg msg--user">Quanto paguei de taxa este ano?</div>
                <div className="msg msg--assistant">
                  Você pagou <strong>R$ 268,95</strong> em taxas em 2026. As taxas são um custo explícito e já estão
                  separadas do efeito do fundo e do dólar no seu resultado.
                  <div className="msg-citations">
                    <span className="citation">
                      <span><span className="cit-label">Extrato nov/2026 · linha 3</span><span className="cit-desc"> · taxa da estrutura</span></span>
                      <span className="tabular">{brl("30.94")}</span>
                    </span>
                    <span className="citation">
                      <span><span className="cit-label">Extrato set/2026 · linha 3</span><span className="cit-desc"> · taxa da estrutura</span></span>
                      <span className="tabular">{brl("25.27")}</span>
                    </span>
                  </div>
                </div>
                <div className="msg msg--user">Devo investir tudo em dólar?</div>
                <div className="msg msg--assistant msg--refused">
                  Não posso dar recomendação de investimento nem previsão de mercado. Posso explicar o que aconteceu
                  no seu extrato e de onde veio cada número.
                </div>
              </div>
              <div className="chat-demo__foot">O assistente não decide por você. Ele mostra a conta.</div>
            </div>
          </div>
        </section>

        <section className="section container" id="assessor">
          <div className="split-2 split-2--reverse">
            <div className="advisor-demo" aria-label="Exemplo de carteira do assessor">
              <div className="advisor-demo__head">
                <div>
                  <span className="advisor-demo__label">Carteira · setembro de 2026</span>
                  <strong>7 clientes · Aurora</strong>
                </div>
                <span className="pill pill--coral">7 com mês negativo</span>
              </div>
              <div className="advisor-demo__row advisor-demo__row--head">
                <span>Cliente</span>
                <span>Resultado</span>
                <span>Sinal</span>
              </div>
              {[
                ["Alice Tavares", "-4171.70", "mês negativo"],
                ["Rafael Menezes", "-3310.35", "mês negativo · taxa alta"],
                ["Marina Costa", "-1318.20", "mês negativo"],
              ].map(([name, value, flag]) => (
                <div className="advisor-demo__row" key={name}>
                  <span>{name}</span>
                  <strong className="negative">{signed(value)}</strong>
                  <span className="flag flag--negative">{flag}</span>
                </div>
              ))}
              <div className="advisor-demo__foot">
                O assessor vê só os próprios clientes. O gestor vê as duas agências.
              </div>
            </div>

            <div className="split-2__copy">
              <h2>O mês da carteira em uma tela.</h2>
              <p>
                Quem teve mês negativo, quem pagou taxa fora do padrão e qual agência captou mais. O mesmo motor,
                com escopo por perfil.
              </p>
              <button className="button button--ghost" onClick={() => void start("ana")} disabled={loadingKey !== null}>
                {loadingKey === "ana" ? "Abrindo…" : "Entrar como assessora"}
              </button>
            </div>
          </div>
        </section>

        <section className="section container" id="prova">
          <div className="proof-band">
            <div className="proof-band__copy">
              <h2>144 meses que fecham.</h2>
              <p>
                Doze carteiras, doze meses cada. Nenhuma diferença acima de R$ 0,01 passou pelo CI. O mesmo código
                de verificação aparece na tela, no PDF e na auditoria.
              </p>
            </div>
            <div className="proof-stamp">
              <span className="proof-stamp__value">144/144</span>
              <span className="proof-stamp__label">meses reconciliados na auditoria</span>
            </div>
          </div>
        </section>

        <section className="section container" id="perfis">
          <div className="section-head">
            <h2>Três perfis para testar.</h2>
            <p className="section-lead">
              Seis perfis fictícios. O investidor vê a própria carteira; o assessor, só os próprios clientes; o
              gestor, as duas agências.
            </p>
          </div>

          <div className="role-grid">
            {MAIN_ROLES.map((role) => (
              <article
                key={role.key}
                className="role-card"
              >
                <span className="role-tag">{role.tag}</span>
                <h3>{role.title}</h3>
                <p>{role.text}</p>
                <button
                  type="button"
                  className="role-card__action"
                  onClick={() => void start(role.key)}
                  disabled={loadingKey !== null}
                >
                  <span>{loadingKey === role.key ? "Abrindo…" : role.action}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </article>
            ))}
          </div>

          <div className="secondary-profiles">
            <span className="small muted">Outros perfis:</span>
            {SECONDARY.map(([key, label]) => (
              <button key={key} type="button" className="link-button" onClick={() => void start(key)} disabled={loadingKey !== null}>
                {label}
              </button>
            ))}
          </div>

          <div className="landing-disclaimer">
            <strong>Protótipo independente.</strong> Todos os nomes, valores, cotas, câmbios e documentos são
            fictícios. Esta é uma proposta para o Hacklab Glina 2026 e não constitui recomendação de investimento,
            oferta de valores mobiliários ou produto da Glina. O assistente não prevê mercado e não recomenda ativos.
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container landing-footer__inner">
          <div>
            <strong>Extrato que se explica</strong>
            <span>Hacklab Glina 2026 · Desafio 3</span>
          </div>
          <div className="landing-footer__meta">
            <span>Dados fictícios</span>
            <span>Sem recomendação de investimento</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
