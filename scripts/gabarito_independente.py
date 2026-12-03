#!/usr/bin/env python3
"""Independent monthly attribution gabarito.

This script deliberately does NOT import the TypeScript engine, the Prisma
client or the app's monthly summaries. It reads the canonical movements CSV,
reimplements FIFO with exact rational arithmetic (fractions.Fraction) and writes
a separate gabarito for the comparator.

Run from the repository root:
    python3 scripts/gabarito_independente.py
"""

from __future__ import annotations

import calendar
import csv
import hashlib
import json
from collections import OrderedDict
from datetime import date
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "docs" / "data" / "movimentos.csv"
OUTPUT = ROOT / "docs" / "data" / "gabarito-independente.csv"
LOTS_OUTPUT = ROOT / "docs" / "data" / "gabarito-lotes.csv"
TOLERANCE_CENTS = Fraction(1, 200)  # R$ 0,005
ROUNDING_TOLERANCE = Fraction(5, 100)  # R$ 0,05, same as the engine

FLOW_ORDER = {"aporte": 0, "resgate": 1, "taxa": 2}


def frac(value: str | None) -> Fraction:
    if value is None or value == "":
        return Fraction(0)
    return Fraction(value)


def round_half_up(value: Fraction, places: int) -> Fraction:
    """Return value rounded to `places` decimals with half-up, exactly."""
    if value < 0:
        return -round_half_up(-value, places)
    factor = 10**places
    scaled = value * factor
    quotient, remainder = divmod(scaled.numerator, scaled.denominator)
    if remainder * 2 >= scaled.denominator:
        quotient += 1
    return Fraction(quotient, factor)


def money(value: Fraction) -> str:
    rounded = round_half_up(value, 2)
    cents = rounded.numerator * 100 // rounded.denominator
    sign = "-" if cents < 0 else ""
    cents = abs(cents)
    return f"{sign}{cents // 100}.{cents % 100:02d}"


def decimal(value: Fraction, places: int) -> str:
    rounded = round_half_up(value, places)
    factor = 10**places
    scaled = rounded * factor
    number = scaled.numerator // scaled.denominator
    sign = "-" if number < 0 else ""
    number = abs(number)
    whole, rest = divmod(number, factor)
    return f"{sign}{whole}.{str(rest).zfill(places)}"


def percent(value: Fraction) -> str:
    return decimal(value, 4)


def days_in_month(month: str) -> int:
    year, month_number = (int(part) for part in month.split("-"))
    return calendar.monthrange(year, month_number)[1]


def dietz_weight(month: str, iso_date: str) -> Fraction:
    total = days_in_month(month)
    day = date.fromisoformat(iso_date).day
    return Fraction(max(0, min(total, total - day)), total)


def read_movements() -> tuple[OrderedDict[tuple[str, str], list[dict]], list[str]]:
    groups: OrderedDict[tuple[str, str], list[dict]] = OrderedDict()
    with INPUT.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            key = (row["perfil"], row["mes"])
            groups.setdefault(key, []).append(row)
    return groups, []


def calculate_month(perfil: str, month: str, rows: list[dict]) -> tuple[dict, list[dict]]:
    opening_rows = [row for row in rows if row["tipo"] == "abertura"]
    closing_rows = [row for row in rows if row["tipo"] == "fechamento"]
    if len(opening_rows) != 1:
        raise ValueError(f"{perfil} {month}: expected 1 opening row, got {len(opening_rows)}")
    if len(closing_rows) != 1:
        raise ValueError(f"{perfil} {month}: expected 1 closing row, got {len(closing_rows)}")

    opening = opening_rows[0]
    closing = closing_rows[0]
    opening_units = frac(opening["quantidade"])
    opening_nav = frac(opening["preco_unitario_usd"])
    opening_fx = frac(opening["cambio_aplicado"])
    closing_nav = frac(closing["preco_unitario_usd"])
    closing_fx = frac(closing["cambio_aplicado"])

    opening_value = opening_units * opening_nav * opening_fx
    lots: list[dict] = []
    if opening_units > 0:
        lots.append({"units": opening_units, "nav": opening_nav, "fx": opening_fx})

    flows = [row for row in rows if row["tipo"] in FLOW_ORDER]
    flows.sort(key=lambda row: (row["data"], FLOW_ORDER[row["tipo"]], row["id"]))

    contributions = Fraction(0)
    redemptions = Fraction(0)
    fees = Fraction(0)
    asset_effect = Fraction(0)
    fx_effect = Fraction(0)
    interaction_effect = Fraction(0)
    purchased_units = Fraction(0)
    redeemed_units = Fraction(0)
    fee_units = Fraction(0)
    lot_segments: list[dict] = []

    def consume(units: Fraction, exit_nav: Fraction, exit_fx: Fraction, segment_type: str) -> None:
        nonlocal asset_effect, fx_effect, interaction_effect
        remaining = units
        for lot in lots:
            if remaining <= 0:
                break
            if lot["units"] <= 0:
                continue
            take = min(lot["units"], remaining)
            nav_delta = exit_nav - lot["nav"]
            fx_delta = exit_fx - lot["fx"]
            asset = take * lot["fx"] * nav_delta
            fx = take * lot["nav"] * fx_delta
            interaction = take * nav_delta * fx_delta
            asset_effect += asset
            fx_effect += fx
            interaction_effect += interaction
            lot_segments.append(
                {
                    "perfil": perfil,
                    "mes": month,
                    "tipo": segment_type,
                    "unidades": take,
                    "nav_entrada": lot["nav"],
                    "fx_entrada": lot["fx"],
                    "nav_saida": exit_nav,
                    "fx_saida": exit_fx,
                    "efeito_fundo": asset,
                    "efeito_dolar": fx,
                    "efeito_combinado": interaction,
                }
            )
            lot["units"] -= take
            remaining -= take
        if remaining > 0:
            raise ValueError(f"{perfil} {month}: insufficient units, missing {remaining}")

    for row in flows:
        units = frac(row["quantidade"])
        nav = frac(row["preco_unitario_usd"])
        fx = frac(row["cambio_aplicado"])
        value = units * nav * fx
        kind = row["tipo"]
        if kind == "aporte":
            contributions += value
            purchased_units += units
            lots.append({"units": units, "nav": nav, "fx": fx})
        else:
            consume(units, nav, fx, kind)
            if kind == "resgate":
                redemptions += value
                redeemed_units += units
            else:
                fees += value
                fee_units += units

    closing_units = sum((lot["units"] for lot in lots), Fraction(0))
    closing_value = closing_units * closing_nav * closing_fx
    for lot in lots:
        if lot["units"] <= 0:
            continue
        nav_delta = closing_nav - lot["nav"]
        fx_delta = closing_fx - lot["fx"]
        asset = lot["units"] * lot["fx"] * nav_delta
        fx = lot["units"] * lot["nav"] * fx_delta
        interaction = lot["units"] * nav_delta * fx_delta
        asset_effect += asset
        fx_effect += fx
        interaction_effect += interaction
        lot_segments.append(
            {
                "perfil": perfil,
                "mes": month,
                "tipo": "fechamento",
                "unidades": lot["units"],
                "nav_entrada": lot["nav"],
                "fx_entrada": lot["fx"],
                "nav_saida": closing_nav,
                "fx_saida": closing_fx,
                "efeito_fundo": asset,
                "efeito_dolar": fx,
                "efeito_combinado": interaction,
            }
        )

    unit_difference = opening_units + purchased_units - redeemed_units - fee_units - closing_units
    if unit_difference != 0:
        raise ValueError(f"{perfil} {month}: unit reconciliation failed: {unit_difference}")

    opening_value_r = round_half_up(opening_value, 2)
    closing_value_r = round_half_up(closing_value, 2)
    contributions_r = round_half_up(contributions, 2)
    redemptions_r = round_half_up(redemptions, 2)
    fees_r = round_half_up(fees, 2)
    asset_r = round_half_up(asset_effect, 2)
    fx_r = round_half_up(fx_effect, 2)
    interaction_r = round_half_up(interaction_effect, 2)

    before_adjustment = (
        opening_value_r
        + contributions_r
        - redemptions_r
        - fees_r
        + asset_r
        + fx_r
        + interaction_r
    )
    residual = closing_value_r - before_adjustment
    interaction_r += residual
    result_r = asset_r + fx_r + interaction_r - fees_r
    change_r = closing_value_r - opening_value_r
    cash_result_r = closing_value_r - opening_value_r - contributions_r + redemptions_r
    identity_difference = closing_value_r - (
        opening_value_r
        + contributions_r
        - redemptions_r
        - fees_r
        + asset_r
        + fx_r
        + interaction_r
    )
    cash_difference = result_r - cash_result_r

    precise_result = asset_effect + fx_effect + interaction_effect - fees
    denominator = opening_value
    for row in flows:
        units = frac(row["quantidade"])
        nav = frac(row["preco_unitario_usd"])
        fx = frac(row["cambio_aplicado"])
        value = units * nav * fx
        weight = dietz_weight(month, row["data"])
        if row["tipo"] == "aporte":
            denominator += value * weight
        else:
            denominator -= value * weight
    return_pct = (
        round_half_up(precise_result * 100 / denominator, 4)
        if denominator > 0
        else Fraction(0)
    )

    if residual != 0 and abs(residual) > ROUNDING_TOLERANCE:
        raise ValueError(f"{perfil} {month}: interaction residual too large: {residual}")
    if abs(cash_difference) > TOLERANCE_CENTS:
        raise ValueError(f"{perfil} {month}: cash difference too large: {cash_difference}")
    if abs(identity_difference) > TOLERANCE_CENTS:
        raise ValueError(f"{perfil} {month}: identity difference too large: {identity_difference}")

    checksum_payload = {
        "perfil": perfil,
        "mes": month,
        "opening": [decimal(opening_units, 6), decimal(opening_nav, 6), decimal(opening_fx, 6)],
        "closing": [decimal(closing_nav, 6), decimal(closing_fx, 6)],
        "flows": [
            [
                row["id"],
                row["tipo"],
                row["data"],
                decimal(frac(row["quantidade"]), 6),
                decimal(frac(row["preco_unitario_usd"]), 6),
                decimal(frac(row["cambio_aplicado"]), 6),
                money(frac(row["quantidade"]) * frac(row["preco_unitario_usd"]) * frac(row["cambio_aplicado"])),
            ]
            for row in flows
        ],
        "values": [
            money(opening_value_r),
            money(contributions_r),
            money(redemptions_r),
            money(fees_r),
            money(asset_r),
            money(fx_r),
            money(interaction_r),
            money(result_r),
            money(closing_value_r),
        ],
    }
    checksum = hashlib.sha256(
        json.dumps(checksum_payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()

    row = {
        "perfil": perfil,
        "mes": month,
        "abertura_brl": money(opening_value_r),
        "aportes_brl": money(contributions_r),
        "resgates_brl": money(redemptions_r),
        "taxas_brl": money(fees_r),
        "efeito_fundo_brl": money(asset_r),
        "efeito_dolar_brl": money(fx_r),
        "efeito_combinado_brl": money(interaction_r),
        "resultado_brl": money(result_r),
        "variacao_brl": money(change_r),
        "fechamento_brl": money(closing_value_r),
        "retorno_pct": percent(return_pct),
        "unidades_abertura": decimal(opening_units, 6),
        "unidades_fechamento": decimal(closing_units, 6),
        "resultado_caixa_brl": money(cash_result_r),
        "diferenca_caixa_brl": money(cash_difference),
        "diferenca_brl": money(identity_difference),
        "linhas_lotes": len(lot_segments),
        "checksum_independente": checksum,
        "status": "reconciliado",
        "fecha": "sim",
    }
    return row, lot_segments


def main() -> None:
    groups, _ = read_movements()
    rows: list[dict] = []
    lot_rows: list[dict] = []
    for (perfil, month), group in groups.items():
        row, segments = calculate_month(perfil, month, group)
        rows.append(row)
        lot_rows.extend(segments)

    if len(rows) != 144:
        raise SystemExit(f"expected 144 monthly rows, got {len(rows)}")

    header = [
        "perfil",
        "mes",
        "abertura_brl",
        "aportes_brl",
        "resgates_brl",
        "taxas_brl",
        "efeito_fundo_brl",
        "efeito_dolar_brl",
        "efeito_combinado_brl",
        "resultado_brl",
        "variacao_brl",
        "fechamento_brl",
        "retorno_pct",
        "unidades_abertura",
        "unidades_fechamento",
        "resultado_caixa_brl",
        "diferenca_caixa_brl",
        "diferenca_brl",
        "linhas_lotes",
        "checksum_independente",
        "status",
        "fecha",
    ]
    with OUTPUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=header, quoting=csv.QUOTE_ALL)
        writer.writeheader()
        writer.writerows(rows)

    lot_header = [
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
    with LOTS_OUTPUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=lot_header, quoting=csv.QUOTE_ALL)
        writer.writeheader()
        for lot in lot_rows:
            writer.writerow(
                {
                    **lot,
                    "unidades": decimal(lot["unidades"], 6),
                    "nav_entrada": decimal(lot["nav_entrada"], 6),
                    "fx_entrada": decimal(lot["fx_entrada"], 6),
                    "nav_saida": decimal(lot["nav_saida"], 6),
                    "fx_saida": decimal(lot["fx_saida"], 6),
                    "efeito_fundo": money(lot["efeito_fundo"]),
                    "efeito_dolar": money(lot["efeito_dolar"]),
                    "efeito_combinado": money(lot["efeito_combinado"]),
                }
            )

    print(f"Independent gabarito: {len(rows)} months, {len(lot_rows)} lot segments")
    print(f"Wrote {OUTPUT}")
    print(f"Wrote {LOTS_OUTPUT}")


if __name__ == "__main__":
    main()
