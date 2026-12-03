#!/usr/bin/env python3
"""Builds docs/data/gabarito.xlsx with auditable formulas.

The workbook is a human-readable third path:
  - Movimentos: raw ledger rows from movimentos.csv
  - Lotes: FIFO segments produced by the independent Python engine, with
    effect formulas in Excel
  - Gabarito: monthly totals built from SUMIFS/ROUND formulas
  - Conferencia: formula results compared with the app gabarito
  - Leia-me: conventions and how to recalculate

Requires XlsxWriter. The exact automated verification is done by
gabarito_independente.py + verify-gabarito.mjs; this workbook is an artifact
for people to inspect and recalculate in Excel/LibreOffice.
"""

from __future__ import annotations

import csv
from pathlib import Path

import xlsxwriter

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs" / "data"
MOVES = DATA / "movimentos.csv"
INDEPENDENT = DATA / "gabarito-independente.csv"
LOTS = DATA / "gabarito-lotes.csv"
APP = DATA / "gabarito-mensal.csv"
OUTPUT = DATA / "gabarito.xlsx"


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def number(value: str | None) -> float | str:
    if value is None or value == "":
        return ""
    try:
        return float(value)
    except ValueError:
        return value


def key(row: dict[str, str]) -> tuple[str, str]:
    return row["perfil"], row["mes"]


def main() -> None:
    movements = read_csv(MOVES)
    independent = read_csv(INDEPENDENT)
    lots = read_csv(LOTS)
    app = read_csv(APP)
    app_by_key = {key(row): row for row in app}

    opening = {key(row): row for row in movements if row["tipo"] == "abertura"}
    closing = {key(row): row for row in movements if row["tipo"] == "fechamento"}

    workbook = xlsxwriter.Workbook(OUTPUT)
    workbook.set_properties(
        {
            "title": "Gabarito independente — Minudência",
            "subject": "Conferência mensal de atribuição",
            "author": "Minudência",
            "comments": "Dados fictícios. Recalcule no Excel ou LibreOffice.",
        }
    )

    title_fmt = workbook.add_format(
        {"bold": True, "font_size": 18, "font_color": "#0D5C4A", "font_name": "Calibri"}
    )
    subtitle_fmt = workbook.add_format({"font_color": "#56645D", "font_size": 10})
    header_fmt = workbook.add_format(
        {
            "bold": True,
            "font_color": "#FFFFFF",
            "bg_color": "#0D5C4A",
            "border": 1,
            "border_color": "#0D5C4A",
            "text_wrap": True,
            "valign": "vcenter",
        }
    )
    text_fmt = workbook.add_format({"valign": "top"})
    money_fmt = workbook.add_format({"num_format": "#,##0.00", "valign": "top"})
    qty_fmt = workbook.add_format({"num_format": "0.000000", "valign": "top"})
    pct_fmt = workbook.add_format({"num_format": "0.0000", "valign": "top"})
    formula_money_fmt = workbook.add_format({"num_format": "#,##0.00", "valign": "top"})
    status_fmt = workbook.add_format({"align": "center", "valign": "top"})

    # ── Leia-me ──────────────────────────────────────────────────────────
    readme = workbook.add_worksheet("Leia-me")
    readme.set_column("A:A", 22)
    readme.set_column("B:H", 18)
    readme.write("A1", "Gabarito independente — Minudência", title_fmt)
    readme.write("A2", "Hacklab Glina 2026 · Desafio 3 · dados fictícios", subtitle_fmt)
    lines = [
        ("O que é", "Terceiro caminho de cálculo, separado do motor TypeScript e dos resumos do app."),
        ("Motor Python", "scripts/gabarito_independente.py usa fractions.Fraction, FIFO e arredondamento half-up ao final."),
        ("Planilha", "As fórmulas desta pasta recalculam os totais a partir de Movimentos e Lotes."),
        ("Lotes", "Os segmentos FIFO foram gerados pelo motor independente; as colunas de efeito são fórmulas."),
        ("Conferência", "A aba Conferencia compara as fórmulas com o gabarito exportado pelo app."),
        ("Tolerância", "R$ 0,05 para a identidade e R$ 0,005 para a comparação automatizada."),
        ("Importante", "O Excel/LibreOffice precisa recalcular as fórmulas. A verificação automática é feita por Python + Node no CI."),
        ("Fonte", "docs/data/movimentos.csv, gabarito-independente.csv, gabarito-lotes.csv e gabarito-mensal.csv."),
    ]
    for index, (label, text) in enumerate(lines, start=4):
        readme.write(index - 1, 0, label, text_fmt)
        readme.write(index - 1, 1, text, text_fmt)
    readme.write("A13", "Como reproduzir", header_fmt)
    readme.write("A14", "cd server && npm run db:export", text_fmt)
    readme.write("A15", "python3 scripts/gabarito_independente.py", text_fmt)
    readme.write("A16", "node scripts/verify-gabarito.mjs", text_fmt)
    readme.write("A17", "python3 scripts/build-gabarito-xlsx.py", text_fmt)

    # ── Movimentos ───────────────────────────────────────────────────────
    moves = workbook.add_worksheet("Movimentos")
    move_headers = [
        "id",
        "perfil",
        "carteira",
        "mes",
        "data",
        "tipo",
        "quantidade",
        "preco_unitario_usd",
        "moeda",
        "cambio_aplicado",
        "valor_brl",
        "valor_usd",
        "tarifa_brl",
        "descricao",
        "linha_extrato",
        "linha_id",
    ]
    for col, header in enumerate(move_headers):
        moves.write(0, col, header, header_fmt)
    for row_index, row in enumerate(movements, start=1):
        for col, header in enumerate(move_headers):
            value = row[header]
            if header in {"quantidade", "preco_unitario_usd", "cambio_aplicado", "valor_brl", "valor_usd", "tarifa_brl"}:
                moves.write_number(row_index, col, float(value), money_fmt if header in {"valor_brl", "valor_usd", "tarifa_brl"} else qty_fmt)
            elif header == "linha_extrato":
                moves.write_number(row_index, col, int(value), text_fmt)
            else:
                moves.write_string(row_index, col, value, text_fmt)
    moves.freeze_panes(1, 0)
    moves.autofilter(0, 0, len(movements), len(move_headers) - 1)
    moves.set_column("A:A", 30)
    moves.set_column("B:B", 20)
    moves.set_column("C:C", 18)
    moves.set_column("D:D", 9)
    moves.set_column("E:E", 11)
    moves.set_column("F:F", 12)
    moves.set_column("G:H", 16)
    moves.set_column("I:I", 8)
    moves.set_column("J:J", 14)
    moves.set_column("K:M", 14)
    moves.set_column("N:N", 30)
    moves.set_column("O:P", 18)

    # ── Lotes ────────────────────────────────────────────────────────────
    lot_sheet = workbook.add_worksheet("Lotes")
    lot_headers = [
        "perfil",
        "mes",
        "tipo",
        "unidades",
        "nav_entrada",
        "fx_entrada",
        "nav_saida",
        "fx_saida",
        "efeito_fundo",
        "efeito_dolar",
        "efeito_combinado",
    ]
    for col, header in enumerate(lot_headers):
        lot_sheet.write(0, col, header, header_fmt)
    for row_index, row in enumerate(lots, start=1):
        lot_sheet.write_string(row_index, 0, row["perfil"], text_fmt)
        lot_sheet.write_string(row_index, 1, row["mes"], text_fmt)
        lot_sheet.write_string(row_index, 2, row["tipo"], text_fmt)
        for col, header in [(3, "unidades"), (4, "nav_entrada"), (5, "fx_entrada"), (6, "nav_saida"), (7, "fx_saida")]:
            lot_sheet.write_number(row_index, col, float(row[header]), qty_fmt)
        excel_row = row_index + 1
        lot_sheet.write_formula(row_index, 8, f"=D{excel_row}*F{excel_row}*(G{excel_row}-E{excel_row})", formula_money_fmt)
        lot_sheet.write_formula(row_index, 9, f"=D{excel_row}*E{excel_row}*(H{excel_row}-F{excel_row})", formula_money_fmt)
        lot_sheet.write_formula(row_index, 10, f"=D{excel_row}*(G{excel_row}-E{excel_row})*(H{excel_row}-F{excel_row})", formula_money_fmt)
    lot_sheet.freeze_panes(1, 0)
    lot_sheet.autofilter(0, 0, len(lots), len(lot_headers) - 1)
    lot_sheet.set_column("A:B", 20)
    lot_sheet.set_column("C:C", 13)
    lot_sheet.set_column("D:H", 14)
    lot_sheet.set_column("I:K", 16)

    # ── Gabarito ─────────────────────────────────────────────────────────
    sheet = workbook.add_worksheet("Gabarito")
    headers = [
        "perfil",
        "mes",
        "abertura_unidades",
        "abertura_nav_usd",
        "abertura_cambio",
        "fechamento_unidades",
        "fechamento_nav_usd",
        "fechamento_cambio",
        "abertura_brl",
        "aportes_brl",
        "resgates_brl",
        "taxas_brl",
        "efeito_fundo_brl",
        "efeito_dolar_brl",
        "combinado_bruto_brl",
        "ajuste_brl",
        "combinado_brl",
        "fechamento_brl",
        "resultado_brl",
        "variacao_brl",
        "caixa_brl",
        "dif_caixa_brl",
        "dif_identidade_brl",
        "status",
        "soma_antes_ajuste_brl",
    ]
    for col, header in enumerate(headers):
        sheet.write(0, col, header, header_fmt)

    mov_last = len(movements) + 1
    lot_last = len(lots) + 1
    for index, row in enumerate(independent):
        row_index = index + 1
        excel_row = row_index + 1
        profile, month = row["perfil"], row["mes"]
        opening_row = opening[(profile, month)]
        closing_row = closing[(profile, month)]
        sheet.write_string(row_index, 0, profile, text_fmt)
        sheet.write_string(row_index, 1, month, text_fmt)
        sheet.write_number(row_index, 2, float(opening_row["quantidade"]), qty_fmt)
        sheet.write_number(row_index, 3, float(opening_row["preco_unitario_usd"]), qty_fmt)
        sheet.write_number(row_index, 4, float(opening_row["cambio_aplicado"]), qty_fmt)
        sheet.write_number(row_index, 5, float(closing_row["quantidade"]), qty_fmt)
        sheet.write_number(row_index, 6, float(closing_row["preco_unitario_usd"]), qty_fmt)
        sheet.write_number(row_index, 7, float(closing_row["cambio_aplicado"]), qty_fmt)

        move_range = f"Movimentos!$B$2:$B${mov_last}"
        month_range = f"Movimentos!$D$2:$D${mov_last}"
        type_range = f"Movimentos!$F$2:$F${mov_last}"
        value_range = f"Movimentos!$K$2:$K${mov_last}"
        lot_profile = f"Lotes!$A$2:$A${lot_last}"
        lot_month = f"Lotes!$B$2:$B${lot_last}"
        lot_fund = f"Lotes!$I$2:$I${lot_last}"
        lot_fx = f"Lotes!$J$2:$J${lot_last}"
        lot_comb = f"Lotes!$K$2:$K${lot_last}"

        sheet.write_formula(row_index, 8, f"=ROUND(C{excel_row}*D{excel_row}*E{excel_row},2)", formula_money_fmt)
        sheet.write_formula(
            row_index,
            9,
            f'=ROUND(SUMIFS({value_range},{move_range},$A{excel_row},{month_range},$B{excel_row},{type_range},"aporte"),2)',
            formula_money_fmt,
        )
        sheet.write_formula(
            row_index,
            10,
            f'=ROUND(-SUMIFS({value_range},{move_range},$A{excel_row},{month_range},$B{excel_row},{type_range},"resgate"),2)',
            formula_money_fmt,
        )
        sheet.write_formula(
            row_index,
            11,
            f'=ROUND(-SUMIFS({value_range},{move_range},$A{excel_row},{month_range},$B{excel_row},{type_range},"taxa"),2)',
            formula_money_fmt,
        )
        sheet.write_formula(
            row_index,
            12,
            f"=ROUND(SUMIFS({lot_fund},{lot_profile},$A{excel_row},{lot_month},$B{excel_row}),2)",
            formula_money_fmt,
        )
        sheet.write_formula(
            row_index,
            13,
            f"=ROUND(SUMIFS({lot_fx},{lot_profile},$A{excel_row},{lot_month},$B{excel_row}),2)",
            formula_money_fmt,
        )
        sheet.write_formula(
            row_index,
            14,
            f"=ROUND(SUMIFS({lot_comb},{lot_profile},$A{excel_row},{lot_month},$B{excel_row}),2)",
            formula_money_fmt,
        )
        sheet.write_formula(row_index, 15, f"=ROUND(R{excel_row}-(I{excel_row}+J{excel_row}-K{excel_row}-L{excel_row}+M{excel_row}+N{excel_row}+O{excel_row}),2)", formula_money_fmt)
        sheet.write_formula(row_index, 16, f"=O{excel_row}+P{excel_row}", formula_money_fmt)
        sheet.write_formula(row_index, 17, f"=ROUND(F{excel_row}*G{excel_row}*H{excel_row},2)", formula_money_fmt)
        sheet.write_formula(row_index, 18, f"=ROUND(M{excel_row}+N{excel_row}+Q{excel_row}-L{excel_row},2)", formula_money_fmt)
        sheet.write_formula(row_index, 19, f"=ROUND(R{excel_row}-I{excel_row},2)", formula_money_fmt)
        sheet.write_formula(row_index, 20, f"=ROUND(R{excel_row}-I{excel_row}-J{excel_row}+K{excel_row},2)", formula_money_fmt)
        sheet.write_formula(row_index, 21, f"=ROUND(S{excel_row}-U{excel_row},2)", formula_money_fmt)
        sheet.write_formula(row_index, 22, f"=ROUND(R{excel_row}-(I{excel_row}+J{excel_row}-K{excel_row}-L{excel_row}+M{excel_row}+N{excel_row}+Q{excel_row}),2)", formula_money_fmt)
        sheet.write_formula(
            row_index,
            23,
            f'=IF(AND(ABS(V{excel_row})<=0.05,ABS(W{excel_row})<=0.05),"ok","falha")',
            status_fmt,
        )
        sheet.write_formula(row_index, 24, f"=I{excel_row}+J{excel_row}-K{excel_row}-L{excel_row}+M{excel_row}+N{excel_row}+O{excel_row}", formula_money_fmt)

    sheet.freeze_panes(1, 2)
    sheet.autofilter(0, 0, len(independent), len(headers) - 1)
    sheet.set_column("A:A", 20)
    sheet.set_column("B:B", 9)
    sheet.set_column("C:H", 14)
    sheet.set_column("I:W", 16)
    sheet.set_column("X:X", 10)
    sheet.set_column("Y:Y", 18)

    # ── Conferencia ──────────────────────────────────────────────────────
    check = workbook.add_worksheet("Conferencia")
    check.write("A1", "Conferência: fórmulas da planilha × gabarito do app", title_fmt)
    check.write("A2", "Diferença máxima (R$)", text_fmt)
    check.write_formula("B2", "=MAX(U6:U149)", formula_money_fmt)
    check.write("A3", "Linhas com falha", text_fmt)
    check.write_formula("B3", '=COUNTIF(V6:V149,"falha")', text_fmt)
    check_headers = [
        "perfil",
        "mes",
        "app_resultado",
        "formula_resultado",
        "dif_resultado",
        "app_fundo",
        "formula_fundo",
        "dif_fundo",
        "app_dolar",
        "formula_dolar",
        "dif_dolar",
        "app_combinado",
        "formula_combinado",
        "dif_combinado",
        "app_fechamento",
        "formula_fechamento",
        "dif_fechamento",
        "app_caixa",
        "formula_caixa",
        "dif_caixa",
        "max_dif",
        "status",
    ]
    for col, header in enumerate(check_headers):
        check.write(4, col, header, header_fmt)
    for index, row in enumerate(independent):
        row_index = index + 5
        excel_row = row_index + 1
        gab_excel_row = index + 2
        profile, month = row["perfil"], row["mes"]
        app_row = app_by_key[(profile, month)]
        check.write_string(row_index, 0, profile, text_fmt)
        check.write_string(row_index, 1, month, text_fmt)
        app_values = [
            ("S", "app_resultado", "formula_resultado", "dif_resultado", (2, 3, 4)),
            ("M", "app_fundo", "formula_fundo", "dif_fundo", (5, 6, 7)),
            ("N", "app_dolar", "formula_dolar", "dif_dolar", (8, 9, 10)),
            ("Q", "app_combinado", "formula_combinado", "dif_combinado", (11, 12, 13)),
            ("R", "app_fechamento", "formula_fechamento", "dif_fechamento", (14, 15, 16)),
            ("U", "app_caixa", "formula_caixa", "dif_caixa", (17, 18, 19)),
        ]
        app_field = {
            "app_resultado": "resultado_brl",
            "app_fundo": "efeito_fundo_brl",
            "app_dolar": "efeito_dolar_brl",
            "app_combinado": "efeito_combinado_brl",
            "app_fechamento": "fechamento_brl",
            "app_caixa": "resultado_caixa_brl",
        }
        for formula_col, app_col, formula_name, diff_name, cols in app_values:
            app_col_index, formula_col_index, diff_col_index = cols
            check.write_number(row_index, app_col_index, float(app_row[app_field[app_col]]), money_fmt)
            check.write_formula(row_index, formula_col_index, f"=Gabarito!{formula_col}{gab_excel_row}", formula_money_fmt)
            check.write_formula(row_index, diff_col_index, f"=ROUND({chr(65 + app_col_index)}{excel_row}-{chr(65 + formula_col_index)}{excel_row},2)", formula_money_fmt)
        check.write_formula(row_index, 20, f"=MAX(E{excel_row},H{excel_row},K{excel_row},N{excel_row},Q{excel_row},T{excel_row})", formula_money_fmt)
        check.write_formula(row_index, 21, f'=IF(U{excel_row}<=0.005,"ok","falha")', status_fmt)
    check.freeze_panes(5, 2)
    check.autofilter(4, 0, 4 + len(independent), len(check_headers) - 1)
    check.set_column("A:A", 20)
    check.set_column("B:B", 9)
    check.set_column("C:W", 18)

    workbook.close()
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
