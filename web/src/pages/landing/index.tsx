import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDemo } from "@/contexts/demo-context";
import { brl, signed } from "@/utils/format";

const MAIN_ROLES = [
  {
    key: "marina",
    tag: "Investidor",
    title: "Marina, 34",
    text: "Aporta todo mês, fez um resgate no meio do ano e quer entender por que o saldo subiu — mas o resultado foi negativo em alguns meses.",
    fallback: "Entrar como investidora",
  },
  {
    key: "ana",
    tag: "Assessor",
    title: "Ana, Aurora",
    text: "Olha 7 clientes, precisa achar quem teve mês negativo e responder às mesmas perguntas sem reconstruir a conta na planilha.",
    fallback: "Entrar como assessora",
  },
  {
    key: "carla",
    tag: "Gestor",
    title: "Carla, gestora",
    text: "Consolida as duas agências, compara captação e patrimônio e quer uma resposta em linguagem natural, com a fonte do dado.",
    fallback: "Entrar como gestora",
  },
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
      <div className="container">
        <header className="row-between" style={{ marginBottom: 38 }}>
          <Link to="/" className="brand" aria-label="Extrato que se explica">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span>
              <span className="brand-name">Extrato que se explica</span>
              <span className="brand-sub">Hacklab Glina 2026 · Desafio 3</span>
            </span>
          </Link>
          <span className="demo-badge">Dados fictícios</span>
        </header>

        {profile && (
          <div className="timeline-note" style={{ marginBottom: 22 }}>
            <span aria-hidden="true">↳</span>
            <span>
              Você já está na demonstração como <strong>{profile.displayName}</strong>.{" "}
              <Link to={profile.role === "advisor" ? "/assessor" : profile.role === "manager" ? "/gestor" : "/app"}>
                Continuar de onde parei
              </Link>
              .
            </span>
          </div>
        )}

        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Transparência que fecha a conta</span>
            <h1>
              Seu extrato está certo. <em>Mas você sabe se ganhou ou perdeu?</em>
            </h1>
            <p className="hero-lead">
              O Extrato que se explica transforma 12 meses de cotas, dólar, aportes, resgates e taxas em três respostas:
              <strong> quanto tenho, o que mudou e por quê</strong>. Em 30 segundos. Com cada número ligado à linha do
              extrato que o originou.
            </p>
            <div className="hero-actions">
              <button className="button" onClick={() => void start("marina")} disabled={loadingKey !== null}>
                {loadingKey === "marina" ? "Abrindo…" : "Entrar como investidor"}
              </button>
              <button className="button button--ghost" onClick={() => void start("ana")} disabled={loadingKey !== null}>
                {loadingKey === "ana" ? "Abrindo…" : "Sou assessor"}
              </button>
              <button className="button button--ghost" onClick={() => void start("carla")} disabled={loadingKey !== null}>
                {loadingKey === "carla" ? "Abrindo…" : "Sou gestor"}
              </button>
            </div>
            <p className="hero-note">
              Sem login, sem instalação. Seis perfis fictícios, 12 meses de extrato e um assistente que só responde com
              fonte.
            </p>
            {error && <p className="negative small" style={{ marginTop: 10 }}>{error}</p>}
          </div>

          <div className="statement-paper" aria-label="Exemplo ilustrativo de extrato explicado">
            <div className="statement-head">
              <div>
                <div className="statement-logo">Extrato explicado · exemplo</div>
                <div className="statement-title">Marina Costa</div>
              </div>
              <div className="statement-meta">
                novembro de 2026
                <br />
                Estrutura Global USD
              </div>
            </div>

            <div className="statement-big">
              <div className="label">Patrimônio em reais</div>
              <div className="value">{brl("38675.67")}</div>
              <div className="sub">US$ 7.819,47 · +6,0% no mês</div>
            </div>

            <div className="statement-rule" />
            <div className="statement-row">
              <span className="k">Variação do mês</span>
              <span className="v positive">{signed("4180.61")}</span>
            </div>
            <div className="statement-row">
              <span className="k">Aporte do mês</span>
              <span className="v">{brl("2000")}</span>
            </div>
            <div className="statement-row">
              <span className="k">Resultado do investimento</span>
              <span className="v positive">{signed("2180.61")}</span>
            </div>
            <div className="statement-row">
              <span className="k">Fundo · dólar · taxas</span>
              <span className="v">+1.995 · +202 · −28</span>
            </div>

            <div className="statement-callout">
              O saldo subiu R$ 4.180,61. Mas R$ 2.000,00 foram aporte. O investimento rendeu R$ 2.180,61 — e o extrato
              mostra de onde veio cada real.
            </div>
            <div className="statement-stamp">FICTÍCIO</div>
          </div>
        </section>

        <section className="landing-section">
          <span className="eyebrow">Como funciona</span>
          <h2>Três perguntas. Uma conta que fecha.</h2>
          <p className="lead">
            O desafio não é desenhar mais um dashboard. É separar o que é aporte, o que é fundo, o que é câmbio e o que
            é taxa — sem esconder mês negativo.
          </p>
          <div className="feature-grid">
            <article className="feature">
              <div className="num">01</div>
              <h3>30 segundos</h3>
              <p>
                Patrimônio em reais e dólares, variação do mês e resultado do investimento separados dos aportes. A
                primeira dobra responde às três perguntas.
              </p>
            </article>
            <article className="feature">
              <div className="num">02</div>
              <h3>De onde veio</h3>
              <p>
                Waterfall de fundo, dólar, taxas e efeito combinado. Cada barra abre as linhas do extrato que formam
                aquele número.
              </p>
            </article>
            <article className="feature">
              <div className="num">03</div>
              <h3>Pergunte ao extrato</h3>
              <p>
                “Quanto paguei de taxa?” responde com o valor e a linha de origem. Se a pergunta pede recomendação ou
                foge dos dados, o assistente se recusa.
              </p>
            </article>
          </div>
        </section>

        <section className="landing-section">
          <span className="eyebrow">Escolha um perfil</span>
          <h2>Entre pelo lado que você quer testar.</h2>
          <p className="lead">
            O mesmo motor serve o investidor, o assessor e o gestor. O perfil muda o escopo e as permissões; os números
            continuam vindo do mesmo ledger.
          </p>
          <div className="role-grid">
            {MAIN_ROLES.map((role) => (
              <button
                key={role.key}
                type="button"
                className="role-card"
                onClick={() => void start(role.key)}
                disabled={loadingKey !== null}
              >
                <span className="role-tag">{role.tag}</span>
                <h3>{role.title}</h3>
                <p>{role.text}</p>
                <span className="button button--small">{loadingKey === role.key ? "Abrindo…" : role.fallback}</span>
              </button>
            ))}
          </div>
          <div className="secondary-profiles">
            <span className="small muted">Outros perfis:</span>
            {[
              ["rafael", "Rafael (investidor)"],
              ["lucia", "Lúcia (investidora)"],
              ["bruno", "Bruno (assessor Meridiano)"],
            ].map(([key, label]) => (
              <button key={key} type="button" className="link-button" onClick={() => void start(key)} disabled={loadingKey !== null}>
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="landing-section">
          <div className="card" style={{ background: "var(--surface)", padding: 26 }}>
            <div className="row-between">
              <div>
                <span className="eyebrow">O que está pronto para testar</span>
                <h2 style={{ fontSize: "clamp(1.7rem, 3vw, 2.2rem)", marginTop: 8 }}>Um produto, não um slide.</h2>
              </div>
              <span className="pill pill--green">144/144 meses fecham</span>
            </div>
            <div className="grid-3" style={{ marginTop: 18 }}>
              <div className="big-stat">
                <div className="k">Investidores</div>
                <div className="v">12</div>
                <div className="d">3 perfis detalhados + 9 para a carteira do assessor</div>
              </div>
              <div className="big-stat">
                <div className="k">Meses de extrato</div>
                <div className="v">144</div>
                <div className="d">12 meses × 12 carteiras fictícias</div>
              </div>
              <div className="big-stat">
                <div className="k">Reconciliação</div>
                <div className="v">100%</div>
                <div className="d">A soma das partes bate com o fechamento em todos os meses</div>
              </div>
            </div>
          </div>
        </section>

        <div className="landing-disclaimer">
          <strong>Demonstração independente.</strong> Todos os nomes, valores, cotas, câmbios e documentos são
          fictícios. Esta é uma proposta para o Hacklab Glina 2026 e não constitui recomendação de investimento,
          oferta de valores mobiliários ou produto da Glina. O assistente não prevê mercado e não recomenda ativos.
        </div>
      </div>
    </div>
  );
}
