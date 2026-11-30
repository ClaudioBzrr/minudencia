import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { demoApi } from "@/services/demo-api";
import type { AssistantCitation, AssistantResponse } from "@/types/demo";
import { brl, monthLabel } from "@/utils/format";

type Message = {
  role: "user" | "assistant";
  text: string;
  citations?: AssistantCitation[];
  refused?: boolean;
};

const SUGGESTIONS: Record<"investor" | "advisor", string[]> = {
  investor: [
    "Quanto rendi este ano?",
    "Quanto paguei de taxa?",
    "Por que setembro foi negativo?",
    "Quanto veio do dólar?",
  ],
  advisor: [
    "Quais clientes tiveram mês negativo em setembro?",
    "Qual agência captou mais em setembro?",
    "Quanto pagamos de taxa?",
    "Qual o patrimônio consolidado?",
  ],
};

export function AssistantPanel({
  mode,
  month,
}: {
  mode: "investor" | "advisor";
  month: string;
}) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages([
      {
        role: "assistant",
        text:
          mode === "investor"
            ? "Olá. Eu leio o seu extrato e respondo com a linha de origem de cada número. Pergunte sobre taxas, dólar, resultado ou um mês específico."
            : "Olá. Eu consulto a carteira da sua área e cito o cliente e o mês de cada número. Pergunte sobre clientes negativos, taxas ou ranking de agências.",
      },
    ]);
  }, [mode, month]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, loading]);

  const ask = async (question: string) => {
    const clean = question.trim();
    if (!clean || loading) return;
    setInput("");
    setMessages((current) => [...current, { role: "user", text: clean }]);
    setLoading(true);
    try {
      const response: AssistantResponse = await demoApi.ask(clean, month);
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
          text: error instanceof Error ? error.message : "Não consegui responder agora.",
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
    <section className="assistant" aria-label="Assistente do extrato">
      <div className="assistant-head">
        <div>
          <h2>Pergunte ao extrato</h2>
          <div className="tiny">Respostas calculadas no motor · com citação da origem</div>
        </div>
        <span className="pill pill--green">Com fonte</span>
      </div>

      <div className="assistant-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`msg msg--${message.role} ${message.refused ? "msg--refused" : ""}`}
          >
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
                      <span className="tabular">{brl(citation.amountBrl)}</span>
                    </>
                  );
                  return href ? (
                    <button
                      key={`${citation.kind}-${citationIndex}`}
                      type="button"
                      className="citation"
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
            <p className="muted">Consultando o extrato…</p>
          </div>
        )}
      </div>

      <div className="assistant-suggestions" aria-label="Perguntas sugeridas">
        {SUGGESTIONS[mode].map((suggestion) => (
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
          Sua pergunta sobre o extrato
        </label>
        <input
          id={`assistant-input-${mode}`}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ex.: por que novembro foi negativo?"
          maxLength={500}
          autoComplete="off"
        />
        <button type="submit" disabled={loading || input.trim().length < 2}>
          Perguntar
        </button>
      </form>
      <div className="assistant-foot">
        O assistente não dá recomendação, não prevê mercado e se recusa a responder quando os dados não bastam.
        {month ? ` Mês em análise: ${monthLabel(month)}.` : ""}
      </div>
    </section>
  );
}
