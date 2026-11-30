import { Decimal } from "@/domain/attribution/decimal";
import { brl, monthLabel, signedBrl } from "@/domain/attribution/format";
import { logger } from "@/logger";
import type {
  AssistantCitation,
  AssistantResponse,
  ClientRow,
  DemoContext,
  RankingRow,
  StatementLineDto,
  SummaryDto,
} from "@/types/domain/demo";
import type { IAdvisorRepository } from "@/types/repositories/advisor-repository";
import type { IInvestorRepository } from "@/types/repositories/investor-repository";

const MONTHS: Record<string, string> = {
  janeiro: "01",
  fevereiro: "02",
  marco: "03",
  abril: "04",
  maio: "05",
  junho: "06",
  julho: "07",
  agosto: "08",
  setembro: "09",
  outubro: "10",
  novembro: "11",
  dezembro: "12",
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function sumField(summaries: SummaryDto[], field: keyof SummaryDto): Decimal {
  return summaries.reduce((acc, summary) => acc.plus(String(summary[field])), new Decimal(0));
}

function percent(value: string): string {
  return `${Number(value).toFixed(1).replace(".", ",")}%`;
}

function periodLabel(months: string[]): string {
  if (months.length === 1) return `em ${monthLabel(months[0])}`;
  const years = new Set(months.map((month) => month.slice(0, 4)));
  if (months.length === 12 && years.size === 1) return `em ${[...years][0]}`;
  return `no período de ${monthLabel(months[0])} a ${monthLabel(months[months.length - 1])}`;
}

function monthInQuestion(question: string): string | null {
  for (const [name, number] of Object.entries(MONTHS)) {
    if (new RegExp(`\\b${name}\\b`).test(question)) {
      const year = question.match(/20\d{2}/)?.[0] ?? "2026";
      return `${year}-${number}`;
    }
  }
  const explicit = question.match(/20\d{2}-(0[1-9]|1[0-2])/)?.[0];
  return explicit ?? null;
}

function clientCitation(client: ClientRow, month: string, amount = client.closingBrl): AssistantCitation {
  return {
    kind: "client_summary",
    month,
    investorId: client.investorId,
    label: `Carteira de ${client.investorName} · ${monthLabel(month)}`,
    amountBrl: amount,
    description: `Resultado ${signedBrl(client.resultBrl)} · taxas ${brl(client.feesBrl)}`,
  };
}

function rankingCitation(row: RankingRow, label: string): AssistantCitation {
  return {
    kind: "ranking",
    label,
    amountBrl: row.closingBrl,
    description: `Captação ${brl(row.contributionsBrl)} · resultado ${signedBrl(row.resultBrl)} · ${row.clients} clientes`,
  };
}

export class AskAssistantService {
  constructor(
    private readonly investorRepository: IInvestorRepository,
    private readonly advisorRepository: IAdvisorRepository,
  ) {}

  async execute(context: DemoContext, rawQuestion: string, requestedMonth?: string): Promise<AssistantResponse> {
    try {
      logger.info(`AskAssistantService: starting for ${context.demoKey}`);
      const question = normalize(rawQuestion);
      if (!question) {
        return this.refuse("Escreva uma pergunta sobre o seu extrato.", "empty", []);
      }

      if (context.role === "investor") {
        return await this.answerInvestor(context, question, requestedMonth);
      }
      return await this.answerAdvisor(context, question, requestedMonth);
    } catch (err) {
      logger.error(`AskAssistantService error: ${err instanceof Error ? err.message : err}`);
      return this.refuse(
        "Não consegui consultar o extrato agora. Tente novamente ou fale com seu assessor.",
        "error",
        [],
      );
    }
  }

  private refuse(answer: string, intent: string, citations: AssistantCitation[]): AssistantResponse {
    return { answer, citations, intent, refused: true, tool: "none" };
  }

  private async answerInvestor(
    context: DemoContext,
    question: string,
    requestedMonth?: string,
  ): Promise<AssistantResponse> {
    const portfolio = await this.investorRepository.findInvestorPortfolio(context.userId);
    if (!portfolio) return this.refuse("Carteira não encontrada para este perfil.", "no_portfolio", []);

    const summaries = await this.investorRepository.listSummaries(portfolio.id);
    if (summaries.length === 0) return this.refuse("Não há extratos para esta carteira.", "no_statements", []);

    const latest = summaries[summaries.length - 1].month;
    const selected =
      requestedMonth && summaries.some((summary) => summary.month === requestedMonth)
        ? requestedMonth
        : latest;

    if (
      /(devo|vale a pena|recomenda|previsao|vai subir|vai cair|comprar mais|vender|melhor investimento|onde investir)/.test(
        question,
      )
    ) {
      return this.refuse(
        "Não posso dar recomendação de investimento nem previsão de mercado. Posso explicar o que aconteceu no seu extrato e de onde veio cada número.",
        "advice",
        [],
      );
    }

    if (
      /(outro cliente|outros clientes|todos os clientes|rafael|lucia|carla|ana ribeiro|bruno salles)/.test(question) &&
      !question.includes(context.demoKey)
    ) {
      return this.refuse(
        "Eu só consigo consultar a sua própria carteira nesta demonstração. Para dados de outro cliente, use o perfil de assessor.",
        "cross_scope",
        [],
      );
    }

    const explicitMonth = monthInQuestion(question);
    const wantsYear = /(ano|12 meses|ano inteiro|total|desde o inicio|os dois semestres)/.test(question);
    const months = explicitMonth
      ? [explicitMonth]
      : wantsYear
        ? summaries.map((summary) => summary.month)
        : [selected];
    const periodSummaries = summaries.filter((summary) => months.includes(summary.month));
    if (periodSummaries.length === 0) {
      return this.refuse("Não encontrei esse mês no extrato.", "month_not_found", []);
    }
    const label = periodLabel(months);
    const selectedSummary = summaries.find((summary) => summary.month === selected) ?? summaries[summaries.length - 1];

    if (/(taxa|taxas|custo|custodia|tarifa)/.test(question)) {
      const total = sumField(periodSummaries, "feesBrl");
      const citations = await this.citationsFor(portfolio.id, months, "fee", 4);
      const answer =
        `Você pagou ${brl(total)} em taxas ${label}. ` +
        `As taxas são um custo explícito e já estão separadas do efeito do fundo e do dólar no seu resultado. ` +
        `No mês selecionado (${monthLabel(selected)}), a taxa foi de ${brl(selectedSummary.feesBrl)}.`;
      return { answer, citations, intent: "fees", refused: false, tool: "get_fee_total" };
    }

    if (/(dolar|cambio|moeda|usd)/.test(question)) {
      const total = sumField(periodSummaries, "fxEffectBrl");
      const citations = await this.citationsFor(portfolio.id, months, "fx_effect", 4);
      const answer =
        `O efeito do dólar ${label} foi ${signedBrl(total)}. ` +
        `Isso não é uma taxa: é a variação do câmbio aplicada às cotas que você tinha em dólar. ` +
        `Quando o real se valoriza, esse efeito costuma ser negativo; quando o dólar sobe, ele ajuda o resultado em reais.`;
      return { answer, citations, intent: "fx_effect", refused: false, tool: "get_fx_effect" };
    }

    if (/(fundo|\bcota\b|\bnav\b|valorizacao|desvalorizacao|\bativo\b)/.test(question)) {
      const total = sumField(periodSummaries, "assetEffectBrl");
      const citations = await this.citationsFor(portfolio.id, months, "asset_effect", 4);
      const answer =
        `O efeito do fundo ${label} foi ${signedBrl(total)}. ` +
        `Ele mede a variação do valor da cota em dólar, separada do câmbio. ` +
        `A soma de fundo, dólar, taxas e efeito combinado fecha exatamente a variação do seu patrimônio.`;
      return { answer, citations, intent: "asset_effect", refused: false, tool: "get_asset_effect" };
    }

    if (/(por que|porque|explica|negativo|perdi|prejuizo)/.test(question)) {
      const negative =
        periodSummaries.find((summary) => Number(summary.resultBrl) < 0) ??
        [...summaries].reverse().find((summary) => Number(summary.resultBrl) < 0);
      if (!negative) {
        return {
          answer: `No período consultado, não há mês com resultado negativo. O último mês (${monthLabel(
            selectedSummary.month,
          )}) fechou em ${signedBrl(selectedSummary.resultBrl)}.`,
          citations: await this.citationsFor(portfolio.id, [selectedSummary.month], "closing", 1),
          intent: "negative_month",
          refused: false,
          tool: "explain_month",
        };
      }
      const citations = [
        ...(await this.citationsFor(portfolio.id, [negative.month], "asset_effect", 1)),
        ...(await this.citationsFor(portfolio.id, [negative.month], "fx_effect", 1)),
        ...(await this.citationsFor(portfolio.id, [negative.month], "fee", 1)),
      ];
      const assetPhrase =
        Number(negative.assetEffectBrl) >= 0
          ? `O fundo somou ${brl(negative.assetEffectBrl)}`
          : `O fundo tirou ${brl(Math.abs(Number(negative.assetEffectBrl)))}`;
      const fxPhrase =
        Number(negative.fxEffectBrl) >= 0
          ? `o dólar somou ${brl(negative.fxEffectBrl)}`
          : `o dólar tirou ${brl(Math.abs(Number(negative.fxEffectBrl)))}`;
      const answer =
        `Em ${monthLabel(negative.month)}, seu resultado foi negativo em ${brl(Math.abs(Number(negative.resultBrl)))}. ` +
        `${assetPhrase}, ${fxPhrase} e as taxas custaram ${brl(negative.feesBrl)}. ` +
        (Number(negative.contributionsBrl) > 0
          ? `Mesmo com aporte no mês (${brl(negative.contributionsBrl)}), o resultado do investimento foi negativo.`
          : "Não houve aporte no mês; a queda veio do investimento.");
      return { answer, citations, intent: "negative_month", refused: false, tool: "explain_month" };
    }

    if (/(quanto tenho|patrimonio|saldo|quanto vale)/.test(question)) {
      const citations = await this.citationsFor(portfolio.id, [selectedSummary.month], "closing", 1);
      const answer =
        `Em ${monthLabel(selectedSummary.month)}, seu patrimônio era ${brl(selectedSummary.closingBrl)} ` +
        `(US$ ${selectedSummary.closingUsd}). ` +
        `No mês, a variação foi ${signedBrl(selectedSummary.changeBrl)} e o resultado do investimento foi ${signedBrl(
          selectedSummary.resultBrl,
        )}.`;
      return { answer, citations, intent: "balance", refused: false, tool: "get_balance" };
    }

    if (/(aporte|aportei|contribui|colocar dinheiro)/.test(question)) {
      const total = sumField(periodSummaries, "contributionsBrl");
      const citations = await this.citationsForKinds(portfolio.id, months, ["contribution"], 4);
      const answer =
        `Você aportou ${brl(total)} ${label}. ` +
        `Aporte não é rendimento: ele aumenta o patrimônio, mas não entra no resultado do investimento. ` +
        `O resultado do período foi ${signedBrl(sumField(periodSummaries, "resultBrl"))}.`;
      return { answer, citations, intent: "contributions", refused: false, tool: "list_transactions" };
    }

    if (/(resgate|resgatei|retirei|saque)/.test(question)) {
      const total = sumField(periodSummaries, "redemptionsBrl");
      const citations = await this.citationsForKinds(portfolio.id, months, ["redemption"], 4);
      const answer =
        `Você resgatou ${brl(total)} ${label}. ` +
        `O resgate reduz o patrimônio, mas não é um prejuízo por si só; o resultado do investimento foi ${signedBrl(
          sumField(periodSummaries, "resultBrl"),
        )}.`;
      return { answer, citations, intent: "redemptions", refused: false, tool: "list_transactions" };
    }

    if (/(rendi|rendimento|resultado|ganhei|ganho|perdi|retorno)/.test(question)) {
      const total = sumField(periodSummaries, "resultBrl");
      const contributions = sumField(periodSummaries, "contributionsBrl");
      const redemptions = sumField(periodSummaries, "redemptionsBrl");
      const citations = await this.citationsFor(portfolio.id, months, "interaction", 2);
      const answer =
        `Seu resultado ${label} foi ${signedBrl(total)}. ` +
        `No mesmo período, os aportes somaram ${brl(contributions)} e os resgates ${brl(redemptions)}. ` +
        `Aportes e resgates são fluxos: eles mudam o patrimônio, mas não são lucro nem prejuízo. ` +
        `O retorno do último mês selecionado foi ${percent(selectedSummary.returnPct)}.`;
      return { answer, citations, intent: "result", refused: false, tool: "get_month_summary" };
    }

    if (/(melhor|pior|comparar|comparacao|diferenca)/.test(question)) {
      const index = summaries.findIndex((summary) => summary.month === selected);
      const previous = summaries[Math.max(0, index - 1)];
      const citations = [
        ...(await this.citationsFor(portfolio.id, [previous.month], "interaction", 1)),
        ...(await this.citationsFor(portfolio.id, [selectedSummary.month], "interaction", 1)),
      ];
      const answer =
        `Comparando ${monthLabel(previous.month)} com ${monthLabel(selectedSummary.month)}: ` +
        `o resultado passou de ${signedBrl(previous.resultBrl)} para ${signedBrl(selectedSummary.resultBrl)}. ` +
        `A diferença veio principalmente de fundo (${signedBrl(selectedSummary.assetEffectBrl)} vs ${signedBrl(
          previous.assetEffectBrl,
        )}) e dólar (${signedBrl(selectedSummary.fxEffectBrl)} vs ${signedBrl(previous.fxEffectBrl)}).`;
      return { answer, citations, intent: "compare", refused: false, tool: "compare_months" };
    }

    if (/(o que e|o que significa|explica o termo|glossario)/.test(question)) {
      const answer = this.glossary(question);
      if (answer) return { answer, citations: [], intent: "glossary", refused: false, tool: "explain_term" };
    }

    const citations = await this.citationsFor(portfolio.id, [selectedSummary.month], "interaction", 2);
    return {
      answer:
        `${selectedSummary.narrative} ` +
        `Você pode me perguntar sobre taxas, dólar, fundo, aportes, resgates, um mês específico ou comparar dois meses.`,
      citations,
      intent: "summary",
      refused: false,
      tool: "get_month_summary",
    };
  }

  private async answerAdvisor(
    context: DemoContext,
    question: string,
    requestedMonth?: string,
  ): Promise<AssistantResponse> {
    const questionMonth = monthInQuestion(question);
    const month =
      questionMonth ??
      (requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : "2026-12");

    if (
      context.role === "advisor" &&
      /(outro assessor|outra agencia|ana ribeiro|bruno salles|aurora|meridiano)/.test(question) &&
      !question.includes(normalize(context.agencyName ?? "")) &&
      !question.includes(normalize(context.displayName))
    ) {
      return this.refuse(
        "Como assessor, você só pode consultar a sua própria carteira nesta demonstração.",
        "cross_scope",
        [],
      );
    }

    const clients = await this.advisorRepository.listClients(
      {
        organizationId: context.organizationId,
        advisorId: context.role === "advisor" ? context.advisorId : undefined,
        agencyId: context.role === "advisor" ? context.agencyId : undefined,
      },
      month,
    );
    if (clients.length === 0) return this.refuse("Não encontrei clientes para este mês.", "no_clients", []);

    if (/(negativo|perderam|quem perdeu|prejuizo)/.test(question)) {
      const negative = clients.filter((client) => Number(client.resultBrl) < 0);
      if (negative.length === 0) {
        return {
          answer: `Nenhum cliente da sua carteira teve resultado negativo em ${monthLabel(month)}.`,
          citations: [],
          intent: "negative_clients",
          refused: false,
          tool: "list_negative_clients",
        };
      }
      const answer =
        `${negative.length} cliente(s) tiveram resultado negativo em ${monthLabel(month)}. ` +
        `Entre os maiores: ` +
        negative
          .slice(0, 5)
          .map((client) => `${client.investorName} (${signedBrl(client.resultBrl)})`)
          .join("; ") +
        ".";
      return {
        answer,
        citations: negative.slice(0, 5).map((client) => clientCitation(client, month, client.resultBrl)),
        intent: "negative_clients",
        refused: false,
        tool: "list_negative_clients",
      };
    }

    if (/(taxa|taxas|custo|custos|tarifa)/.test(question)) {
      const total = clients.reduce((acc, client) => acc.plus(client.feesBrl), new Decimal(0));
      const top = [...clients].sort((a, b) => Number(b.feesBrl) - Number(a.feesBrl)).slice(0, 3);
      return {
        answer:
          `A carteira pagou ${brl(total)} em taxas em ${monthLabel(month)}. ` +
          `Os maiores valores foram ${top.map((client) => `${client.investorName} (${brl(client.feesBrl)})`).join(", ")}.`,
        citations: top.map((client) => clientCitation(client, month, client.feesBrl)),
        intent: "fees",
        refused: false,
        tool: "get_fee_total",
      };
    }

    if (/(agencia|agências|agencia|vendeu|captou|captacao|ranking)/.test(question)) {
      const ranking = await this.advisorRepository.listAgencyRanking(context.organizationId, month);
      const top = ranking[0];
      if (!top) return this.refuse("Não há ranking de agências para este mês.", "no_ranking", []);
      return {
        answer:
          `Em ${monthLabel(month)}, a agência com maior captação foi ${top.name}, com ${brl(
            top.contributionsBrl,
          )} em aportes e ${top.clients} clientes. ` +
          `O patrimônio consolidado dela é ${brl(top.closingBrl)}.`,
        citations: [rankingCitation(top, `Ranking de agências · ${monthLabel(month)}`)],
        intent: "agency_ranking",
        refused: false,
        tool: "get_agency_ranking",
      };
    }

    if (/(assessor|assessores|ranking)/.test(question)) {
      const ranking = await this.advisorRepository.listAdvisorRanking(context.organizationId, month);
      const top = ranking[0];
      if (!top) return this.refuse("Não há ranking de assessores para este mês.", "no_ranking", []);
      return {
        answer:
          `O assessor com maior captação em ${monthLabel(month)} foi ${top.name}, com ${brl(
            top.contributionsBrl,
          )} em aportes e ${top.clients} clientes. ` +
          `O patrimônio sob gestão é ${brl(top.closingBrl)}.`,
        citations: [rankingCitation(top, `Ranking de assessores · ${monthLabel(month)}`)],
        intent: "advisor_ranking",
        refused: false,
        tool: "get_advisor_ranking",
      };
    }

    if (/(patrimonio|aum|total|consolidado|carteira)/.test(question)) {
      const total = clients.reduce((acc, client) => acc.plus(client.closingBrl), new Decimal(0));
      const result = clients.reduce((acc, client) => acc.plus(client.resultBrl), new Decimal(0));
      const negative = clients.filter((client) => Number(client.resultBrl) < 0).length;
      return {
        answer:
          `A carteira consolidada em ${monthLabel(month)} tem ${brl(total)} de patrimônio, ` +
          `${clients.length} clientes, resultado de ${signedBrl(result)} e ${negative} cliente(s) com mês negativo.`,
        citations: clients.slice(0, 2).map((client) => clientCitation(client, month)),
        intent: "aum",
        refused: false,
        tool: "get_aum",
      };
    }

    const named = clients.find((client) => question.includes(normalize(client.investorName.split(" ")[0])));
    if (named) {
      return {
        answer:
          `${named.investorName} tem ${brl(named.closingBrl)} em ${monthLabel(month)}. ` +
          `No mês, o resultado foi ${signedBrl(named.resultBrl)}, com ${brl(named.contributionsBrl)} de aportes, ` +
          `${brl(named.redemptionsBrl)} de resgates e ${brl(named.feesBrl)} de taxas.`,
        citations: [clientCitation(named, month)],
        intent: "client_summary",
        refused: false,
        tool: "get_client_summary",
      };
    }

    return {
      answer:
        `Sua carteira tem ${clients.length} clientes em ${monthLabel(month)}. ` +
        `Pergunte sobre clientes negativos, taxas, patrimônio consolidado ou ranking de agências.`,
      citations: clients.slice(0, 2).map((client) => clientCitation(client, month)),
      intent: "overview",
      refused: false,
      tool: "get_client_summary",
    };
  }

  private glossary(question: string): string | null {
    if (/(cota|token)/.test(question)) {
      return "Uma cota é a menor fração de um investimento coletivo. Quando ela é tokenizada, essa fração ganha um registro digital que pode ser consultado e transferido dentro das regras da estrutura. O token representa a cota, mas não garante, sozinho, liquidez, rentabilidade ou proteção contra perdas.";
    }
    if (/(custodia|custodiante)/.test(question)) {
      return "Custódia é quem guarda e controla os ativos em nome do investidor. Na cota tokenizada, o contrato registra a titularidade, mas a custódia dos recursos e a observância das regras continuam sendo responsabilidades da estrutura e dos prestadores de serviço.";
    }
    if (/(risco|diversificar|diversificacao)/.test(question)) {
      return "Risco é a possibilidade de o resultado ser diferente do esperado. Diversificar entre moedas e ativos reduz a dependência de um único cenário, mas não elimina perdas. O extrato mostra o efeito do fundo e do câmbio separadamente para você entender de onde veio o resultado.";
    }
    return null;
  }

  private async citationsFor(
    portfolioId: string,
    months: string[],
    kind: "closing" | "fee" | "asset_effect" | "fx_effect" | "interaction",
    limit: number,
  ): Promise<AssistantCitation[]> {
    const statements = await Promise.all(months.map((month) => this.investorRepository.findStatement(portfolioId, month)));
    const lines = statements.flatMap((statement, index) =>
      statement ? statement.lines.map((line) => ({ month: months[index], line })) : [],
    );
    return lines
      .filter(({ line }) => line.kind === kind)
      .sort((a, b) => Math.abs(Number(b.line.amountBrl)) - Math.abs(Number(a.line.amountBrl)))
      .slice(0, limit)
      .map(({ month, line }) => this.lineCitation(month, line));
  }

  private async citationsForKinds(
    portfolioId: string,
    months: string[],
    kinds: StatementLineDto["kind"][],
    limit: number,
  ): Promise<AssistantCitation[]> {
    const statements = await Promise.all(months.map((month) => this.investorRepository.findStatement(portfolioId, month)));
    const lines = statements.flatMap((statement, index) =>
      statement ? statement.lines.map((line) => ({ month: months[index], line })) : [],
    );
    return lines
      .filter(({ line }) => kinds.includes(line.kind))
      .sort((a, b) => Math.abs(Number(b.line.amountBrl)) - Math.abs(Number(a.line.amountBrl)))
      .slice(0, limit)
      .map(({ month, line }) => this.lineCitation(month, line));
  }

  private lineCitation(month: string, line: StatementLineDto): AssistantCitation {
    return {
      kind: "statement_line",
      month,
      lineNumber: line.lineNumber,
      label: `Extrato ${monthLabel(month)} · linha ${line.lineNumber}`,
      amountBrl: line.amountBrl,
      description: line.description,
    };
  }
}
