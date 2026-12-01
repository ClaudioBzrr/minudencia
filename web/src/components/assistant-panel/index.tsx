import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/i18n";
import { demoApi } from "@/services/demo-api";
import type { AssistantCitation, AssistantResponse } from "@/types/demo";
import { brl, monthLabel } from "@/utils/format";

type Message = {
  role: "user" | "assistant";
  text: string;
  citations?: AssistantCitation[];
  refused?: boolean;
};

const SUGGESTIONS: Record<"investor" | "advisor", { pt: string[]; en: string[] }> = {
  investor: {
    pt: [
      "Quanto rendi este ano?",
      "Quanto paguei de taxa?",
      "Por que setembro foi negativo?",
      "Quanto veio do dólar?",
    ],
    en: [
      "How much did I earn this year?",
      "How much did I pay in fees?",
      "Why was September negative?",
      "How much came from the dollar?",
    ],
  },
  advisor: {
    pt: [
      "Quais clientes tiveram mês negativo em setembro?",
      "Qual agência captou mais em setembro?",
      "Quanto pagamos de taxa?",
      "Qual o patrimônio consolidado?",
    ],
    en: [
      "Which clients had a negative month in September?",
      "Which agency raised the most in September?",
      "How much did we pay in fees?",
      "What is the consolidated portfolio?",
    ],
  },
};

export function AssistantPanel({
  mode,
  month,
  variant = "sidebar",
  onClose,
}: {
  mode: "investor" | "advisor";
  month: string;
  variant?: "sidebar" | "drawer";
  onClose?: () => void;
}) {
  const navigate = useNavigate();
  const { locale, pick } = useI18n();
  const drawer = variant === "drawer";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const hasConversation = messages.length > 1;
  const greeting =
    mode === "investor"
      ? pick(
          "Olá. Eu leio o seu extrato e respondo com a linha de origem de cada número. Pergunte sobre taxas, dólar, resultado ou um mês específico.",
          "Hi. I read your statement and answer with the source line for every number. Ask about fees, the dollar, the result or a specific month.",
        )
      : pick(
          "Olá. Eu consulto a carteira da sua área e cito o cliente e o mês de cada número. Pergunte sobre clientes negativos, taxas ou ranking de agências.",
          "Hi. I query your area's portfolio and cite the client and month behind every number. Ask about negative clients, fees or the agency ranking.",
        );

  useEffect(() => {
    setMessages([{ role: "assistant", text: greeting }]);
  }, [greeting, month]);

  const resetConversation = () => {
    setMessages([{ role: "assistant", text: greeting }]);
    setInput("");
  };

  useLayoutEffect(() => {
    const log = logRef.current;
    if (!log) return;
    const last = log.lastElementChild as HTMLElement | null;
    if (!last) return;
    const logRect = log.getBoundingClientRect();
    const lastRect = last.getBoundingClientRect();
    log.scrollTop += lastRect.top - logRect.top - 8;
  }, [messages, loading]);

  const ask = async (question: string) => {
    const clean = question.trim();
    if (!clean || loading) return;
    setInput("");
    setMessages((current) => [...current, { role: "user", text: clean }]);
    setLoading(true);
    try {
      const response: AssistantResponse = await demoApi.ask(clean, month, locale);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: response.answer,
          citations: response.citations,
          refused: response.refused,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            error instanceof Error
              ? error.message
              : pick("Não consegui responder agora.", "I could not answer right now."),
          refused: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const citationLink = (citation: AssistantCitation) => {
    if (citation.kind !== "statement_line") return null;
    return `/app/extrato/${citation.month}#linha-${citation.lineNumber}`;
  };

  return (
    <section
      className={`assistant${drawer ? " assistant--chat assistant--drawer" : ""}`}
      aria-label={pick("Assistente do extrato", "Statement assistant")}
    >
      <div className="assistant-head">
        <div className="assistant-identity">
          <img
            className="assistant-avatar"
            src="/assets/lina/lina-rosto.png"
            alt=""
            aria-hidden="true"
            width="44"
            height="44"
          />
          <div>
            <h2>{pick("Pergunte ao extrato", "Ask the statement")}</h2>
            <div className="tiny">
              Lina · {pick(
                "respostas calculadas no motor · com citação da origem",
                "answers calculated by the engine · with source citations",
              )}
            </div>
          </div>
        </div>
        <div className="assistant-head-actions">
          {hasConversation && (
            <button type="button" className="link-button assistant-reset" onClick={resetConversation}>
              {pick("Limpar conversa", "Clear conversation")}
            </button>
          )}
          <span className="pill pill--green">{pick("Com fonte", "With sources")}</span>
          {onClose && (
            <button
              type="button"
              className="assistant-close"
              onClick={onClose}
              aria-label={pick("Fechar assistente", "Close assistant")}
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div
        className="assistant-log"
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`msg msg--${message.role} ${message.refused ? "msg--refused" : ""}`}
          >
            {message.role === "assistant" && (
              <img
                className="msg-avatar"
                src={`/assets/lina/${
                  message.refused
                    ? "lina-alerta"
                    : index === 0
                      ? "lina-ola"
                      : "lina-explicando"
                }.png`}
                alt=""
                aria-hidden="true"
                width="36"
                height="48"
              />
            )}
            <p>{message.text}</p>
            {message.citations && message.citations.length > 0 && (
              <div className="msg-citations">
                {message.citations.map((citation, citationIndex) => {
                  const href = citationLink(citation);
                  const content = (
                    <>
                      <span>
                        <span className="cit-label">{citation.label}</span>
                        <span className="cit-desc"> · {citation.description}</span>
                      </span>
                      <span className="cit-value">
                        <span className="tabular">{brl(citation.amountBrl)}</span>
                        {href && (
                          <span className="cit-open" aria-hidden="true">
                            ↗
                          </span>
                        )}
                      </span>
                    </>
                  );
                  return href ? (
                    <button
                      key={`${citation.kind}-${citationIndex}`}
                      type="button"
                      className="citation"
                      aria-label={`${citation.label}. ${pick("Abrir a linha no extrato", "Open the line in the statement")}`}
                      title={pick("Abrir a linha no extrato", "Open the line in the statement")}
                      onClick={() => navigate(href)}
                    >
                      {content}
                    </button>
                  ) : (
                    <div key={`${citation.kind}-${citationIndex}`} className="citation">
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="msg msg--assistant">
            <img
              className="msg-avatar"
              src="/assets/lina/lina-pensando.png"
              alt=""
              aria-hidden="true"
              width="36"
              height="48"
            />
            <p className="muted">
              <span className="typing-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {pick("Consultando o extrato…", "Querying the statement…")}
            </p>
          </div>
        )}
      </div>

      <div className="assistant-compose">
        <div
          className="assistant-suggestions"
          aria-label={pick("Perguntas sugeridas", "Suggested questions")}
        >
          {SUGGESTIONS[mode][locale].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="suggestion"
              onClick={() => void ask(suggestion)}
              disabled={loading}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form
          className="assistant-form"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(input);
          }}
        >
          <label className="sr-only" htmlFor={`assistant-input-${mode}`}>
            {pick("Sua pergunta sobre o extrato", "Your question about the statement")}
          </label>
          <input
            id={`assistant-input-${mode}`}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={pick("Ex.: por que o mês caiu?", "E.g.: why did it fall?")}
            maxLength={500}
            autoComplete="off"
          />
          <button type="submit" disabled={loading || input.trim().length < 2}>
            {pick("Perguntar", "Ask")}
          </button>
        </form>
        <div className="assistant-foot">
          {pick(
            "O assistente não dá recomendação, não prevê mercado e se recusa a responder quando os dados não bastam.",
            "The assistant does not recommend investments, does not forecast the market and refuses to answer when the data is insufficient.",
          )}
          {month ? ` ${pick("Mês em análise", "Month under review")}: ${monthLabel(month)}.` : ""}
        </div>
      </div>
    </section>
  );
}
