import { Link } from "react-router-dom";
import { useI18n } from "@/i18n";
import type { Summary } from "@/types/demo";
import { signed } from "@/utils/format";

const ROWS: {
  key: keyof Summary;
  label: string;
  labelEn: string;
  help: string;
  helpEn: string;
  kind: string;
  linkEn: string;
}[] = [
  {
    key: "assetEffectBrl",
    label: "Fundo",
    labelEn: "Fund",
    help: "variação da cota em USD",
    helpEn: "change in unit value in USD",
    kind: "asset_effect",
    linkEn: "See fund lines",
  },
  {
    key: "fxEffectBrl",
    label: "Dólar",
    labelEn: "Dollar",
    help: "variação do câmbio",
    helpEn: "FX rate change",
    kind: "fx_effect",
    linkEn: "See dollar lines",
  },
  {
    key: "feesBrl",
    label: "Taxas",
    labelEn: "Fees",
    help: "custo explícito do mês",
    helpEn: "explicit monthly cost",
    kind: "fee",
    linkEn: "See fee lines",
  },
  {
    key: "interactionBrl",
    label: "Combinado",
    labelEn: "Combined",
    help: "cota × dólar",
    helpEn: "unit × dollar",
    kind: "interaction",
    linkEn: "See combined-effect lines",
  },
];

export function Waterfall({ summary }: { summary: Summary }) {
  const { pick } = useI18n();
  const values = ROWS.map((row) => Number(summary[row.key]));
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));

  return (
    <div className="waterfall" key={summary.month} aria-label={pick("De onde veio o resultado do mês", "Where the month's result came from")}>
      {ROWS.map((row, index) => {
        const raw = values[index];
        const value = row.key === "feesBrl" ? -raw : raw;
        const width = Math.max(0.4, (Math.abs(value) / max) * 50);
        const positive = value >= 0;
        return (
          <div key={row.key}>
            <div className="wf-row">
              <div>
                <div className="wf-label">{pick(row.label, row.labelEn)}</div>
                <div className="tiny muted">{pick(row.help, row.helpEn)}</div>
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
              {pick(`Ver linhas de ${row.label.toLowerCase()}`, row.linkEn)}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
