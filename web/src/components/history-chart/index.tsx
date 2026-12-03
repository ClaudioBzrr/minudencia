import { useId } from "react";
import { useI18n } from "@/i18n";
import type { MonthPoint } from "@/types/demo";
import { brl, monthShort, pct, signed } from "@/utils/format";

export function HistoryChart({
  months,
  selected,
  onSelect,
}: {
  months: MonthPoint[];
  selected: string;
  onSelect: (month: string) => void;
}) {
  const gradientId = useId();
  const { pick } = useI18n();
  const width = 720;
  const height = 220;
  const padX = 24;
  const padTop = 18;
  const padBottom = 34;
  const values = months.map((month) => Number(month.closingBrl));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const plotWidth = width - padX * 2;
  const plotHeight = height - padTop - padBottom;
  const x = (index: number) => padX + (months.length <= 1 ? 0 : (index * plotWidth) / (months.length - 1));
  const y = (value: number) => padTop + ((max - value) / span) * plotHeight;
  const points = months.map((month, index) => `${x(index)},${y(Number(month.closingBrl))}`).join(" ");
  const area = `M ${x(0)} ${height - padBottom} L ${points.split(" ").join(" L ")} L ${x(months.length - 1)} ${height - padBottom} Z`;

  return (
    <div className="chart-wrap">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label={pick(
          `Patrimônio em reais ao longo de ${months.length} meses. Mês selecionado: ${selected}.`,
          `Portfolio value in BRL over ${months.length} months. Selected month: ${selected}.`,
        )}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d5c4a" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0d5c4a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((fraction) => {
          const lineY = padTop + plotHeight * fraction;
          return <line key={fraction} className="chart-grid" x1={padX} x2={width - padX} y1={lineY} y2={lineY} />;
        })}
        <path className="chart-area" d={area} fill={`url(#${gradientId})`} />
        <polyline key={selected} className="chart-line" points={points} pathLength={1} />
        {months.map((month, index) => {
          const isSelected = month.month === selected;
          const negative = Number(month.resultBrl) < 0;
          const label = `${monthShort(month.month)}: ${brl(month.closingBrl)} · ${pick("resultado", "result")} ${signed(month.resultBrl)}`;
          return (
            <g
              key={month.month}
              className={`chart-point ${isSelected ? "is-selected" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={`${pick("Abrir", "Open")} ${label}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(month.month)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onSelect(month.month);
              }}
            >
              <circle className="chart-dot-hit" cx={x(index)} cy={y(Number(month.closingBrl))} r={22} />
              <circle
                className={`chart-dot ${negative ? "chart-dot--negative" : ""} ${isSelected ? "chart-dot--active" : ""}`}
                cx={x(index)}
                cy={y(Number(month.closingBrl))}
                r={isSelected ? 5 : 3.4}
                pointerEvents="none"
              />
              {index % 2 === 0 && (
                <text className="chart-label" x={x(index)} y={height - 14} textAnchor="middle" pointerEvents="none">
                  {monthShort(month.month)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="chart-table small muted">
        <summary>{pick("Ver os 12 meses em tabela", "View the 12 months as a table")}</summary>
        <div className="table-wrap table-wrap--cards" style={{ marginTop: 10 }} tabIndex={0} role="region" aria-label={pick("Tabela dos 12 meses", "12-month table")}>
          <table className="data">
            <caption className="sr-only">{pick("Patrimônio e resultado por mês", "Portfolio value and result by month")}</caption>
            <thead>
              <tr>
                <th scope="col">{pick("Mês", "Month")}</th>
                <th scope="col" className="num">{pick("Patrimônio", "Portfolio value")}</th>
                <th scope="col" className="num">{pick("Resultado", "Result")}</th>
                <th scope="col" className="num">{pick("Retorno", "Return")}</th>
                <th scope="col">{pick("Ação", "Action")}</th>
              </tr>
            </thead>
            <tbody>
              {months.map((month) => (
                <tr key={month.month} className={month.month === selected ? "is-highlight" : undefined}>
                  <td data-label={pick("Mês", "Month")}>{monthShort(month.month)}</td>
                  <td className="num" data-label={pick("Patrimônio", "Portfolio value")}>{brl(month.closingBrl)}</td>
                  <td className={`num ${Number(month.resultBrl) >= 0 ? "positive" : "negative"}`} data-label={pick("Resultado", "Result")}>{signed(month.resultBrl)}</td>
                  <td className="num" data-label={pick("Retorno", "Return")}>{pct(month.returnPct)}</td>
                  <td data-label={pick("Ação", "Action")}>
                    <button type="button" className="link-button" onClick={() => onSelect(month.month)}>
                      {pick("abrir", "open")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
