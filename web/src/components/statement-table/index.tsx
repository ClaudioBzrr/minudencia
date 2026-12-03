import { useEffect } from "react";
import { useI18n } from "@/i18n";
import type { StatementLine } from "@/types/demo";
import { brl, isoDate, usd } from "@/utils/format";

const KIND_LABEL: Record<StatementLine["kind"], { pt: string; en: string }> = {
  opening: { pt: "saldo inicial", en: "Opening balance" },
  contribution: { pt: "aporte", en: "Contribution" },
  redemption: { pt: "resgate", en: "Redemption" },
  fee: { pt: "taxa", en: "Fee" },
  asset_effect: { pt: "efeito do fundo", en: "Fund effect" },
  fx_effect: { pt: "efeito do dólar", en: "Dollar effect" },
  interaction: { pt: "efeito combinado", en: "Combined effect" },
  closing: { pt: "saldo final", en: "Closing balance" },
};

export function StatementTable({
  lines,
  highlightKind,
  activeLine,
  brokenLine,
  duplicateLineId,
}: {
  lines: StatementLine[];
  highlightKind?: string | null;
  activeLine?: number | null;
  brokenLine?: number | null;
  duplicateLineId?: string;
}) {
  const { locale, pick } = useI18n();

  useEffect(() => {
    if (!activeLine) return;
    const element = document.getElementById(`linha-${activeLine}`);
    if (element) {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
      element.focus({ preventScroll: true });
    }
  }, [activeLine, lines]);

  return (
    <div
      className="table-wrap table-wrap--cards table-wrap--statement"
      tabIndex={0}
      role="region"
      aria-label={pick("Tabela do extrato.", "Statement table.")}
    >
      <table className="data">
        <caption className="sr-only">
          {pick("Linhas do extrato com valores em reais e dólares", "Statement lines with values in BRL and USD")}
        </caption>
        <thead>
          <tr>
            <th scope="col">{pick("Linha", "Line")}</th>
            <th scope="col">{pick("Data", "Date")}</th>
            <th scope="col">{pick("Descrição", "Description")}</th>
            <th scope="col" className="num">{pick("Em reais", "In BRL")}</th>
            <th scope="col" className="num">{pick("Em dólar", "In USD")}</th>
            <th scope="col" className="num">{pick("Câmbio", "FX rate")}</th>
            <th scope="col" className="num">{pick("Cotas", "Units")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const highlighted = highlightKind === line.kind;
            const active = activeLine === line.lineNumber;
            const broken = brokenLine === line.lineNumber;
            const duplicate = duplicateLineId === line.id;
            const formula =
              line.metadata && typeof line.metadata.formula === "string" ? line.metadata.formula : null;
            return (
              <tr
                id={duplicate ? undefined : `linha-${line.lineNumber}`}
                key={line.id}
                tabIndex={-1}
                className={
                  broken ? "is-broken" : active ? "is-active" : highlighted ? "is-highlight" : undefined
                }
              >
                <td className="line-no" data-label={pick("Linha", "Line")}>{line.lineNumber}</td>
                <td className={`small muted${line.occurredAt ? "" : " is-empty"}`} data-label={pick("Data", "Date")}>{line.occurredAt ? isoDate(line.occurredAt) : "—"}</td>
                <td className="line-desc" data-label={pick("Descrição", "Description")}>
                  {line.description}
                  <small>{KIND_LABEL[line.kind][locale]}</small>
                  {formula && <small>{formula}</small>}
                </td>
                <td className={`num ${Number(line.amountBrl) < 0 ? "negative" : ""}`} data-label={pick("Em reais", "In BRL")}>{brl(line.amountBrl)}</td>
                <td className={`num muted${line.amountUsd ? "" : " is-empty"}`} data-label={pick("Em dólar", "In USD")}>{line.amountUsd ? usd(line.amountUsd) : "—"}</td>
                <td className={`num muted${line.fxRate ? "" : " is-empty"}`} data-label={pick("Câmbio", "FX rate")}>{line.fxRate ? Number(line.fxRate).toFixed(4) : "—"}</td>
                <td className={`num muted${line.units ? "" : " is-empty"}`} data-label={pick("Cotas", "Units")}>{line.units ? Number(line.units).toFixed(2) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
