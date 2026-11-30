import { Link } from "react-router-dom";
import type { Summary } from "@/types/demo";
import { signed } from "@/utils/format";

const ROWS: {
  key: keyof Summary;
  label: string;
  kind: string;
  help: string;
}[] = [
  { key: "assetEffectBrl", label: "Fundo", kind: "asset_effect", help: "variação da cota em USD" },
  { key: "fxEffectBrl", label: "Dólar", kind: "fx_effect", help: "variação do câmbio" },
  { key: "feesBrl", label: "Taxas", kind: "fee", help: "custo explícito do mês" },
  { key: "interactionBrl", label: "Combinado", kind: "interaction", help: "cota × dólar" },
];

export function Waterfall({ summary }: { summary: Summary }) {
  const values = ROWS.map((row) => Number(summary[row.key]));
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));

  return (
    <div className="waterfall" key={summary.month} aria-label="De onde veio o resultado do mês">
      {ROWS.map((row, index) => {
        const raw = values[index];
        const value = row.key === "feesBrl" ? -raw : raw;
        const width = Math.max(0.4, (Math.abs(value) / max) * 50);
        const positive = value >= 0;
        return (
          <div key={row.key}>
            <div className="wf-row">
              <div>
                <div className="wf-label">{row.label}</div>
                <div className="tiny muted">{row.help}</div>
              </div>
              <div className="wf-track" aria-hidden="true">
                <span className="wf-zero" />
                <span
                  className={`wf-bar ${positive ? "wf-bar--pos" : "wf-bar--neg"}`}
                  style={positive ? { left: "50%", width: `${width}%` } : { right: "50%", width: `${width}%` }}
                />
              </div>
              <div className={`wf-value ${positive ? "positive" : "negative"}`}>{signed(value)}</div>
            </div>
            <Link className="wf-link" to={`/app/extrato/${summary.month}?kind=${row.kind}`}>
              Ver linhas de {row.label.toLowerCase()}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
