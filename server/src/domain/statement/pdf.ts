import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { brl, monthLabel, signedBrl } from "@/domain/attribution/format";
import type { StatementResponse } from "@/types/domain/demo";

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 46;
const INK = rgb(0.08, 0.11, 0.16);
const MUTED = rgb(0.38, 0.42, 0.48);
const LINE = rgb(0.86, 0.88, 0.9);
const GREEN = rgb(0.02, 0.42, 0.32);
const RED = rgb(0.72, 0.17, 0.17);
const SAND = rgb(0.98, 0.96, 0.92);

function pdfMoney(value: string): string {
  return brl(value).replace("−", "-");
}

function pdfSigned(value: string): string {
  return signedBrl(value).replace("−", "-");
}

function wrap(text: string, maxWidth: number, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderStatementPdf(statement: StatementResponse): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([A4.width, A4.height]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const { summary, profile, portfolio } = statement;

  let y = A4.height - MARGIN;

  page.drawText("EXTRATO QUE SE EXPLICA", { x: MARGIN, y, size: 9, font: bold, color: GREEN });
  y -= 24;
  page.drawText("Extrato explicado", { x: MARGIN, y, size: 26, font: bold, color: INK });
  y -= 18;
  page.drawText(`${profile.displayName} · ${monthLabel(statement.month)}`, {
    x: MARGIN,
    y,
    size: 11,
    font: regular,
    color: MUTED,
  });
  y -= 12;
  page.drawText(`${portfolio.fundName} · ${portfolio.label} · ${portfolio.agencyName}`, {
    x: MARGIN,
    y,
    size: 9,
    font: regular,
    color: MUTED,
  });
  y -= 20;
  page.drawText("DADOS FICTÍCIOS — DOCUMENTO DE DEMONSTRAÇÃO", {
    x: MARGIN,
    y,
    size: 8,
    font: bold,
    color: RED,
  });
  y -= 26;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: A4.width - MARGIN, y }, thickness: 1, color: LINE });
  y -= 24;

  const boxes = [
    { label: "Patrimônio em reais", value: pdfMoney(summary.closingBrl), tone: INK },
    { label: "Patrimônio em dólar", value: `US$ ${summary.closingUsd}`, tone: INK },
    { label: "Variação do mês", value: pdfSigned(summary.changeBrl), tone: Number(summary.changeBrl) >= 0 ? GREEN : RED },
    { label: "Resultado do mês", value: pdfSigned(summary.resultBrl), tone: Number(summary.resultBrl) >= 0 ? GREEN : RED },
  ];
  const boxWidth = (A4.width - MARGIN * 2 - 18) / 2;
  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index];
    const x = MARGIN + (index % 2) * (boxWidth + 18);
    const boxY = y - (Math.floor(index / 2) * 58);
    page.drawRectangle({ x, y: boxY - 44, width: boxWidth, height: 50, color: SAND });
    page.drawText(box.label, { x: x + 10, y: boxY - 8, size: 8, font: regular, color: MUTED });
    page.drawText(box.value, { x: x + 10, y: boxY - 30, size: 16, font: bold, color: box.tone });
  }
  y -= 128;

  const narrativeLines = wrap(summary.narrative, A4.width - MARGIN * 2, regular, 10);
  for (const line of narrativeLines) {
    page.drawText(line, { x: MARGIN, y, size: 10, font: regular, color: INK });
    y -= 14;
  }
  y -= 10;

  page.drawText("De onde veio o resultado", { x: MARGIN, y, size: 12, font: bold, color: INK });
  y -= 18;
  const components = [
    ["Fundo (variação da cota)", summary.assetEffectBrl],
    ["Dólar (variação do câmbio)", summary.fxEffectBrl],
    ["Taxas", `-${summary.feesBrl}`],
    ["Efeito combinado", summary.interactionBrl],
  ] as const;
  for (const [label, value] of components) {
    page.drawText(label, { x: MARGIN, y, size: 9, font: regular, color: MUTED });
    page.drawText(pdfSigned(value), { x: A4.width - MARGIN - 90, y, size: 9, font: bold, color: Number(value) >= 0 ? GREEN : RED });
    page.drawLine({ start: { x: MARGIN, y: y - 5 }, end: { x: A4.width - MARGIN, y: y - 5 }, thickness: 0.4, color: LINE });
    y -= 18;
  }

  y -= 6;
  page.drawText("Linhas do extrato", { x: MARGIN, y, size: 12, font: bold, color: INK });
  y -= 16;
  page.drawText("Linha", { x: MARGIN, y, size: 7.5, font: bold, color: MUTED });
  page.drawText("Descrição", { x: MARGIN + 34, y, size: 7.5, font: bold, color: MUTED });
  page.drawText("Valor", { x: A4.width - MARGIN - 90, y, size: 7.5, font: bold, color: MUTED });
  y -= 12;

  for (const line of statement.lines) {
    if (y < 100) {
      const next = doc.addPage([A4.width, A4.height]);
      y = A4.height - MARGIN;
      next.drawText("Linhas do extrato (continuação)", { x: MARGIN, y, size: 10, font: bold, color: INK });
      y -= 18;
    }
    const currentPage = doc.getPages()[doc.getPageCount() - 1];
    currentPage.drawText(String(line.lineNumber), { x: MARGIN, y, size: 7.5, font: regular, color: MUTED });
    const description = line.description.length > 58 ? `${line.description.slice(0, 56)}…` : line.description;
    currentPage.drawText(description, { x: MARGIN + 34, y, size: 7.5, font: regular, color: INK });
    currentPage.drawText(pdfSigned(line.amountBrl), { x: A4.width - MARGIN - 90, y, size: 7.5, font: regular, color: Number(line.amountBrl) >= 0 ? INK : RED });
    y -= 13;
  }

  y = Math.max(60, y);
  page.drawLine({ start: { x: MARGIN, y: 58 }, end: { x: A4.width - MARGIN, y: 58 }, thickness: 0.7, color: LINE });
  page.drawText("Documento fictício. Não é recomendação de investimento.", {
    x: MARGIN,
    y: 42,
    size: 7.5,
    font: regular,
    color: MUTED,
  });
  page.drawText(`checksum ${summary.checksum.slice(0, 16)}…`, {
    x: A4.width - MARGIN - 150,
    y: 42,
    size: 7,
    font: regular,
    color: MUTED,
  });

  return Buffer.from(await doc.save());
}
