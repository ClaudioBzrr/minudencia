import { useEffect } from "react";
import type { StatementLine } from "@/types/demo";
import { brl, isoDate, usd } from "@/utils/format";

const KIND_LABEL: Record<StatementLine["kind"], string> = {
  opening: "saldo inicial",
  contribution: "aporte",
  redemption: "resgate",
  fee: "taxa",
  asset_effect: "efeito do fundo",
  fx_effect: "efeito do dólar",
  interaction: "efeito combinado",
  closing: "saldo final",
};

export function StatementTable({
  lines,
  highlightKind,
  activeLine,
}: {
  lines: StatementLine[];
  highlightKind?: string | null;
  activeLine?: number | null;
}) {
  useEffect(() => {
    if (!activeLine) return;
    const element = document.getElementById(`linha-${activeLine}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.focus({ preventScroll: true });
    }
  }, [activeLine]);

  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabela do extrato. Deslize ou use as setas para ver todas as colunas.">
      <table className="data">
        <caption className="sr-only">Linhas do extrato com valores em reais e dólares</caption>
        <thead>
          <tr>
            <th scope="col">Linha</th>
            <th scope="col">Data</th>
            <th scope="col">Descrição</th>
            <th scope="col" className="num">Em reais</th>
            <th scope="col" className="num">Em dólar</th>
            <th scope="col" className="num">Câmbio</th>
            <th scope="col" className="num">Cotas</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const highlighted = highlightKind === line.kind;
            const active = activeLine === line.lineNumber;
            const formula =
              line.metadata && typeof line.metadata.formula === "string" ? line.metadata.formula : null;
            return (
              <tr
                id={`linha-${line.lineNumber}`}
                key={line.id}
                tabIndex={-1}
                className={active ? "is-active" : highlighted ? "is-highlight" : undefined}
              >
                <td className="line-no">{line.lineNumber}</td>
                <td className="small muted">{line.occurredAt ? isoDate(line.occurredAt) : "—"}</td>
                <td className="line-desc">
                  {line.description}
                  <small>{KIND_LABEL[line.kind]}</small>
                  {formula && <small>{formula}</small>}
                </td>
                <td className={`num ${Number(line.amountBrl) < 0 ? "negative" : ""}`}>{brl(line.amountBrl)}</td>
                <td className="num muted">{line.amountUsd ? usd(line.amountUsd) : "—"}</td>
                <td className="num muted">{line.fxRate ? Number(line.fxRate).toFixed(4) : "—"}</td>
                <td className="num muted">{line.units ? Number(line.units).toFixed(2) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
