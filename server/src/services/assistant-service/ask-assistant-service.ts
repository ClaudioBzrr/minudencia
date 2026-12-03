import { Decimal } from "@/domain/attribution/decimal";
import { CitationIntegrityError, resolveNumberedLine } from "@/domain/attribution/citation-integrity";
import { brl, brlEn, monthLabel, monthLabelEn, signedBrl, signedBrlEn } from "@/domain/attribution/format";
import { localizeLine, narrativeEn, type Locale } from "@/i18n/labels";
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

const MONTHS_PT: Record<string, string> = {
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

const MONTHS_EN: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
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

function percent(value: string, locale: Locale): string {
  const n = Number(value).toFixed(1);
  return locale === "en" ? `${n}%` : `${n.replace(".", ",")}%`;
}

function monthName(month: string, locale: Locale): string {
  return locale === "en" ? monthLabelEn(month) : monthLabel(month);
}

function periodLabel(months: string[], locale: Locale): string {
  if (months.length === 1) {
    return locale === "en" ? `in ${monthLabelEn(months[0])}` : `em ${monthLabel(months[0])}`;
  }
  const years = new Set(months.map((month) => month.slice(0, 4)));
  if (months.length === 12 && years.size === 1) {
    return locale === "en" ? `in ${[...years][0]}` : `em ${[...years][0]}`;
  }
  return locale === "en"
    ? `from ${monthLabelEn(months[0])} to ${monthLabelEn(months[months.length - 1])}`
    : `no período de ${monthLabel(months[0])} a ${monthLabel(months[months.length - 1])}`;
}

function monthInQuestion(question: string, locale: Locale): string | null {
  const maps = locale === "en" ? [MONTHS_EN, MONTHS_PT] : [MONTHS_PT, MONTHS_EN];
  for (const map of maps) {
    for (const [name, number] of Object.entries(map)) {
      if (new RegExp(`\\b${name}\\b`).test(question)) {
        const year = question.match(/20\d{2}/)?.[0] ?? "2026";
        return `${year}-${number}`;
      }
    }
  }
  const explicit = question.match(/20\d{2}-(0[1-9]|1[0-2])/)?.[0];
  return explicit ?? null;
}

function clientCitation(
  client: ClientRow,
  month: string,
  locale: Locale,
  amount = client.closingBrl,
): AssistantCitation {
  return {
    kind: "client_summary",
    month,
    investorId: client.investorId,
    label:
      locale === "en"
        ? `Portfolio of ${client.investorName} · ${monthLabelEn(month)}`
        : `Carteira de ${client.investorName} · ${monthLabel(month)}`,
    amountBrl: amount,
    description:
      locale === "en"
        ? `Result ${signedBrlEn(client.resultBrl)} · fees ${brlEn(client.feesBrl)}`
        : `Resultado ${signedBrl(client.resultBrl)} · taxas ${brl(client.feesBrl)}`,
  };
}

function rankingCitation(row: RankingRow, label: string, locale: Locale): AssistantCitation {
  return {
    kind: "ranking",
    label,
    amountBrl: row.closingBrl,
    description:
      locale === "en"
        ? `Contributions ${brlEn(row.contributionsBrl)} · result ${signedBrlEn(row.resultBrl)} · ${row.clients} clients`
        : `Captação ${brl(row.contributionsBrl)} · resultado ${signedBrl(row.resultBrl)} · ${row.clients} clientes`,
  };
}

export class AskAssistantService {
  constructor(
    private readonly investorRepository: IInvestorRepository,
    private readonly advisorRepository: IAdvisorRepository,
  ) {}

  async execute(
    context: DemoContext,
    rawQuestion: string,
    requestedMonth?: string,
    locale: Locale = "pt",
  ): Promise<AssistantResponse> {
    try {
      logger.info(`AskAssistantService: starting for ${context.demoKey} (${locale})`);
      const question = normalize(rawQuestion);
      if (!question) {
        return this.refuse(
          locale === "en" ? "Write a question about your statement." : "Escreva uma pergunta sobre o seu extrato.",
          "empty",
          [],
        );
      }

      if (context.role === "investor") {
        return await this.answerInvestor(context, question, locale, requestedMonth);
      }
      return await this.answerAdvisor(context, question, locale, requestedMonth);
    } catch (err) {
      logger.error(`AskAssistantService error: ${err instanceof Error ? err.message : err}`);
      return this.refuse(
        locale === "en"
          ? "I could not query the statement right now. Try again or talk to your advisor."
          : "Não consegui consultar o extrato agora. Tente novamente ou fale com seu assessor.",
        "error",
        [],
      );
    }
  }

  private refuse(answer: string, intent: string, citations: AssistantCitation[]): AssistantResponse {
    return { answer, citations, intent, refused: true, tool: "none" };
  }

  private money(value: string | Decimal, locale: Locale): string {
    return locale === "en" ? brlEn(value) : brl(value);
  }

  private signed(value: string | Decimal, locale: Locale): string {
    return locale === "en" ? signedBrlEn(value) : signedBrl(value);
  }

  private async answerInvestor(
    context: DemoContext,
    question: string,
    locale: Locale,
    requestedMonth?: string,
  ): Promise<AssistantResponse> {
    const en = locale === "en";
    const portfolio = await this.investorRepository.findInvestorPortfolio(context.userId);
    if (!portfolio) {
      return this.refuse(en ? "Portfolio not found for this profile." : "Carteira não encontrada para este perfil.", "no_portfolio", []);
    }

    const summaries = await this.investorRepository.listSummaries(portfolio.id);
    if (summaries.length === 0) {
      return this.refuse(en ? "There are no statements for this portfolio." : "Não há extratos para esta carteira.", "no_statements", []);
    }

    const latest = summaries[summaries.length - 1].month;
    const selected =
      requestedMonth && summaries.some((summary) => summary.month === requestedMonth) ? requestedMonth : latest;

    if (
      (en
        ? /(should i|worth it|recommend|recommendation|forecast|predict|will it (go up|rise|fall)|buy more|sell|best investment|where should i invest|good investment)/
        : /(devo|vale a pena|recomenda|previsao|vai subir|vai cair|comprar mais|vender|melhor investimento|onde investir)/
      ).test(question)
    ) {
      return this.refuse(
        en
          ? "I cannot give investment recommendations or market forecasts. I can explain what happened in your statement and where each number came from."
          : "Não posso dar recomendação de investimento nem previsão de mercado. Posso explicar o que aconteceu no seu extrato e de onde veio cada número.",
        "advice",
        [],
      );
    }

    if (
      /(outro cliente|outros clientes|todos os clientes|other client|other clients|all clients|rafael|lucia|carla|ana ribeiro|bruno salles)/.test(
        question,
      ) &&
      !question.includes(context.demoKey)
    ) {
      return this.refuse(
        en
          ? "I can only access your own portfolio in this demo. For another client's data, use the advisor profile."
          : "Eu só consigo consultar a sua própria carteira nesta demonstração. Para dados de outro cliente, use o perfil de assessor.",
        "cross_scope",
        [],
      );
    }

    const explicitMonth = monthInQuestion(question, locale);
    const wantsYear = en
      ? /(year|12 months|full year|total|since the beginning|both halves)/.test(question)
      : /(ano|12 meses|ano inteiro|total|desde o inicio|os dois semestres)/.test(question);
    const months = explicitMonth
      ? [explicitMonth]
      : wantsYear
        ? summaries.map((summary) => summary.month)
        : [selected];
    const periodSummaries = summaries.filter((summary) => months.includes(summary.month));
    if (periodSummaries.length === 0) {
      return this.refuse(en ? "I could not find that month in the statement." : "Não encontrei esse mês no extrato.", "month_not_found", []);
    }
    const label = periodLabel(months, locale);
    const selectedSummary = summaries.find((summary) => summary.month === selected) ?? summaries[summaries.length - 1];

    if ((en ? /(fee|fees|cost|costs|custody|charge)/ : /(taxa|taxas|custo|custodia|tarifa)/).test(question)) {
      const total = sumField(periodSummaries, "feesBrl");
      const citations = await this.citationsFor(portfolio.id, months, "fee", 4, locale);
      const answer = en
        ? `You paid ${this.money(total, locale)} in fees ${label}. ` +
          `Fees are an explicit cost and are already separated from the fund and dollar effects in your result. ` +
          `In the selected month (${monthName(selected, locale)}), the fee was ${this.money(selectedSummary.feesBrl, locale)}.`
        : `Você pagou ${this.money(total, locale)} em taxas ${label}. ` +
          `As taxas são um custo explícito e já estão separadas do efeito do fundo e do dólar no seu resultado. ` +
          `No mês selecionado (${monthName(selected, locale)}), a taxa foi de ${this.money(selectedSummary.feesBrl, locale)}.`;
      return { answer, citations, intent: "fees", refused: false, tool: "get_fee_total" };
    }

    if ((en ? /(dollar|exchange rate|currency|usd|fx|\breal\b)/ : /(dolar|cambio|moeda|usd)/).test(question)) {
      const total = sumField(periodSummaries, "fxEffectBrl");
      const citations = await this.citationsFor(portfolio.id, months, "fx_effect", 4, locale);
      const answer = en
        ? `The dollar effect ${label} was ${this.signed(total, locale)}. ` +
          `This is not a fee: it is the FX variation applied to the units you held in dollars. ` +
          `When the real strengthens, this effect is usually negative; when the dollar rises, it helps the result in reais.`
        : `O efeito do dólar ${label} foi ${this.signed(total, locale)}. ` +
          `Isso não é uma taxa: é a variação do câmbio aplicada às cotas que você tinha em dólar. ` +
          `Quando o real se valoriza, esse efeito costuma ser negativo; quando o dólar sobe, ele ajuda o resultado em reais.`;
      return { answer, citations, intent: "fx_effect", refused: false, tool: "get_fx_effect" };
    }

    if ((en ? /(fund|\bunit\b|\bnav\b|appreciation|depreciation|\basset\b)/ : /(fundo|\bcota\b|\bnav\b|valorizacao|desvalorizacao|\bativo\b)/).test(question)) {
      const total = sumField(periodSummaries, "assetEffectBrl");
      const citations = await this.citationsFor(portfolio.id, months, "asset_effect", 4, locale);
      const answer = en
        ? `The fund effect ${label} was ${this.signed(total, locale)}. ` +
          `It measures the change in the unit value in dollars, separated from FX. ` +
          `Fund, dollar, fees and the combined effect add up exactly to the change in your portfolio.`
        : `O efeito do fundo ${label} foi ${this.signed(total, locale)}. ` +
          `Ele mede a variação do valor da cota em dólar, separada do câmbio. ` +
          `A soma de fundo, dólar, taxas e efeito combinado fecha exatamente a variação do seu patrimônio.`;
      return { answer, citations, intent: "asset_effect", refused: false, tool: "get_asset_effect" };
    }

    if ((en ? /(why|because|explain|negative|lost|loss)/ : /(por que|porque|explica|negativo|perdi|prejuizo)/).test(question)) {
      const negative =
        periodSummaries.find((summary) => Number(summary.resultBrl) < 0) ??
        [...summaries].reverse().find((summary) => Number(summary.resultBrl) < 0);
      if (!negative) {
        return {
          answer: en
            ? `In the period, there is no month with a negative result. The latest month (${monthName(
                selectedSummary.month,
                locale,
              )}) closed at ${this.signed(selectedSummary.resultBrl, locale)}.`
            : `No período consultado, não há mês com resultado negativo. O último mês (${monthName(
                selectedSummary.month,
                locale,
              )}) fechou em ${this.signed(selectedSummary.resultBrl, locale)}.`,
          citations: await this.citationsFor(portfolio.id, [selectedSummary.month], "closing", 1, locale),
          intent: "negative_month",
          refused: false,
          tool: "explain_month",
        };
      }
      const citations = [
        ...(await this.citationsFor(portfolio.id, [negative.month], "asset_effect", 1, locale)),
        ...(await this.citationsFor(portfolio.id, [negative.month], "fx_effect", 1, locale)),
        ...(await this.citationsFor(portfolio.id, [negative.month], "fee", 1, locale)),
      ];
      const assetPhrase = en
        ? Number(negative.assetEffectBrl) >= 0
          ? `The fund added ${this.money(negative.assetEffectBrl, locale)}`
          : `The fund reduced ${this.money(Math.abs(Number(negative.assetEffectBrl)).toFixed(2), locale)}`
        : Number(negative.assetEffectBrl) >= 0
          ? `O fundo somou ${this.money(negative.assetEffectBrl, locale)}`
          : `O fundo tirou ${this.money(Math.abs(Number(negative.assetEffectBrl)).toFixed(2), locale)}`;
      const fxPhrase = en
        ? Number(negative.fxEffectBrl) >= 0
          ? `the dollar added ${this.money(negative.fxEffectBrl, locale)}`
          : `the dollar reduced ${this.money(Math.abs(Number(negative.fxEffectBrl)).toFixed(2), locale)}`
        : Number(negative.fxEffectBrl) >= 0
          ? `o dólar somou ${this.money(negative.fxEffectBrl, locale)}`
          : `o dólar tirou ${this.money(Math.abs(Number(negative.fxEffectBrl)).toFixed(2), locale)}`;
      const answer = en
        ? `In ${monthName(negative.month, locale)}, your result was negative by ${this.money(
            Math.abs(Number(negative.resultBrl)).toFixed(2),
            locale,
          )}. ` +
          `${assetPhrase}, ${fxPhrase} and fees cost ${this.money(negative.feesBrl, locale)}. ` +
          (Number(negative.contributionsBrl) > 0
            ? `Even with a contribution in the month (${this.money(negative.contributionsBrl, locale)}), the investment result was negative.`
            : "There was no contribution in the month; the decline came from the investment.")
        : `Em ${monthName(negative.month, locale)}, seu resultado foi negativo em ${this.money(
            Math.abs(Number(negative.resultBrl)).toFixed(2),
            locale,
          )}. ` +
          `${assetPhrase}, ${fxPhrase} e as taxas custaram ${this.money(negative.feesBrl, locale)}. ` +
          (Number(negative.contributionsBrl) > 0
            ? `Mesmo com aporte no mês (${this.money(negative.contributionsBrl, locale)}), o resultado do investimento foi negativo.`
            : "Não houve aporte no mês; a queda veio do investimento.");
      return { answer, citations, intent: "negative_month", refused: false, tool: "explain_month" };
    }

    if ((en ? /(how much do i have|net worth|portfolio|balance|worth)/ : /(quanto tenho|patrimonio|saldo|quanto vale)/).test(question)) {
      const citations = await this.citationsFor(portfolio.id, [selectedSummary.month], "closing", 1, locale);
      const answer = en
        ? `In ${monthName(selectedSummary.month, locale)}, your portfolio was ${this.money(selectedSummary.closingBrl, locale)} ` +
          `(US$ ${selectedSummary.closingUsd}). ` +
          `In the month, the change was ${this.signed(selectedSummary.changeBrl, locale)} and the investment result was ${this.signed(
            selectedSummary.resultBrl,
            locale,
          )}.`
        : `Em ${monthName(selectedSummary.month, locale)}, seu patrimônio era ${this.money(selectedSummary.closingBrl, locale)} ` +
          `(US$ ${selectedSummary.closingUsd}). ` +
          `No mês, a variação foi ${this.signed(selectedSummary.changeBrl, locale)} e o resultado do investimento foi ${this.signed(
            selectedSummary.resultBrl,
            locale,
          )}.`;
      return { answer, citations, intent: "balance", refused: false, tool: "get_balance" };
    }

    if ((en ? /(contribution|contributed|deposit|deposited|put money)/ : /(aporte|aportei|contribui|colocar dinheiro)/).test(question)) {
      const total = sumField(periodSummaries, "contributionsBrl");
      const citations = await this.citationsForKinds(portfolio.id, months, ["contribution"], 4, locale);
      const answer = en
        ? `You contributed ${this.money(total, locale)} ${label}. ` +
          `A contribution is not a return: it increases the portfolio but does not enter the investment result. ` +
          `The result for the period was ${this.signed(sumField(periodSummaries, "resultBrl"), locale)}.`
        : `Você aportou ${this.money(total, locale)} ${label}. ` +
          `Aporte não é rendimento: ele aumenta o patrimônio, mas não entra no resultado do investimento. ` +
          `O resultado do período foi ${this.signed(sumField(periodSummaries, "resultBrl"), locale)}.`;
      return { answer, citations, intent: "contributions", refused: false, tool: "list_transactions" };
    }

    if ((en ? /(redemption|redeemed|withdraw|withdrawal|redeem)/ : /(resgate|resgatei|retirei|saque)/).test(question)) {
      const total = sumField(periodSummaries, "redemptionsBrl");
      const citations = await this.citationsForKinds(portfolio.id, months, ["redemption"], 4, locale);
      const answer = en
        ? `You redeemed ${this.money(total, locale)} ${label}. ` +
          `A redemption reduces the portfolio but is not a loss by itself; the investment result was ${this.signed(
            sumField(periodSummaries, "resultBrl"),
            locale,
          )}.`
        : `Você resgatou ${this.money(total, locale)} ${label}. ` +
          `O resgate reduz o patrimônio, mas não é um prejuízo por si só; o resultado do investimento foi ${this.signed(
            sumField(periodSummaries, "resultBrl"),
            locale,
          )}.`;
      return { answer, citations, intent: "redemptions", refused: false, tool: "list_transactions" };
    }

    if ((en ? /(return|result|earned|gain|gained|profit|yield|performance)/ : /(rendi|rendimento|resultado|ganhei|ganho|perdi|retorno)/).test(question)) {
      const total = sumField(periodSummaries, "resultBrl");
      const contributions = sumField(periodSummaries, "contributionsBrl");
      const redemptions = sumField(periodSummaries, "redemptionsBrl");
      const citations = await this.citationsFor(portfolio.id, months, "interaction", 2, locale);
      const answer = en
        ? `Your result ${label} was ${this.signed(total, locale)}. ` +
          `In the same period, contributions totaled ${this.money(contributions, locale)} and redemptions ${this.money(redemptions, locale)}. ` +
          `Contributions and redemptions are flows: they change the portfolio but are not profit or loss. ` +
          `The return in the latest selected month was ${percent(selectedSummary.returnPct, locale)}.`
        : `Seu resultado ${label} foi ${this.signed(total, locale)}. ` +
          `No mesmo período, os aportes somaram ${this.money(contributions, locale)} e os resgates ${this.money(redemptions, locale)}. ` +
          `Aportes e resgates são fluxos: eles mudam o patrimônio, mas não são lucro nem prejuízo. ` +
          `O retorno do último mês selecionado foi ${percent(selectedSummary.returnPct, locale)}.`;
      return { answer, citations, intent: "result", refused: false, tool: "get_month_summary" };
    }

    if ((en ? /(best|worst|compare|comparison|difference)/ : /(melhor|pior|comparar|comparacao|diferenca)/).test(question)) {
      const index = summaries.findIndex((summary) => summary.month === selected);
      const previous = summaries[Math.max(0, index - 1)];
      const citations = [
        ...(await this.citationsFor(portfolio.id, [previous.month], "interaction", 1, locale)),
        ...(await this.citationsFor(portfolio.id, [selectedSummary.month], "interaction", 1, locale)),
      ];
      const answer = en
        ? `Comparing ${monthName(previous.month, locale)} with ${monthName(selectedSummary.month, locale)}: ` +
          `the result moved from ${this.signed(previous.resultBrl, locale)} to ${this.signed(selectedSummary.resultBrl, locale)}. ` +
          `The difference came mainly from the fund (${this.signed(selectedSummary.assetEffectBrl, locale)} vs ${this.signed(
            previous.assetEffectBrl,
            locale,
          )}) and the dollar (${this.signed(selectedSummary.fxEffectBrl, locale)} vs ${this.signed(previous.fxEffectBrl, locale)}).`
        : `Comparando ${monthName(previous.month, locale)} com ${monthName(selectedSummary.month, locale)}: ` +
          `o resultado passou de ${this.signed(previous.resultBrl, locale)} para ${this.signed(selectedSummary.resultBrl, locale)}. ` +
          `A diferença veio principalmente de fundo (${this.signed(selectedSummary.assetEffectBrl, locale)} vs ${this.signed(
            previous.assetEffectBrl,
            locale,
          )}) e dólar (${this.signed(selectedSummary.fxEffectBrl, locale)} vs ${this.signed(previous.fxEffectBrl, locale)}).`;
      return { answer, citations, intent: "compare", refused: false, tool: "compare_months" };
    }

    if ((en ? /(what is|what does|explain the term|glossary|meaning of)/ : /(o que e|o que significa|explica o termo|glossario)/).test(question)) {
      const answer = this.glossary(question, locale);
      if (answer) return { answer, citations: [], intent: "glossary", refused: false, tool: "explain_term" };
    }

    const citations = await this.citationsFor(portfolio.id, [selectedSummary.month], "interaction", 2, locale);
    return {
      answer: en
        ? `${narrativeEn(selectedSummary)} ` +
          `You can ask me about fees, the dollar, the fund, contributions, redemptions, a specific month, or compare two months.`
        : `${selectedSummary.narrative} ` +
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
    locale: Locale,
    requestedMonth?: string,
  ): Promise<AssistantResponse> {
    const en = locale === "en";
    const questionMonth = monthInQuestion(question, locale);
    const month =
      questionMonth ??
      (requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : "2026-12");

    if (
      context.role === "advisor" &&
      /(outro assessor|outra agencia|ana ribeiro|bruno salles|aurora|meridiano|other advisor|other agency)/.test(question) &&
      !question.includes(normalize(context.agencyName ?? "")) &&
      !question.includes(normalize(context.displayName))
    ) {
      return this.refuse(
        en
          ? "As an advisor, you can only access your own portfolio in this demo."
          : "Como assessor, você só pode consultar a sua própria carteira nesta demonstração.",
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
    if (clients.length === 0) {
      return this.refuse(en ? "I could not find clients for this month." : "Não encontrei clientes para este mês.", "no_clients", []);
    }

    if ((en ? /(negative|lost|loss|who lost)/ : /(negativo|perderam|quem perdeu|prejuizo)/).test(question)) {
      const negative = clients.filter((client) => Number(client.resultBrl) < 0);
      if (negative.length === 0) {
        return {
          answer: en
            ? `No client in your portfolio had a negative result in ${monthName(month, locale)}.`
            : `Nenhum cliente da sua carteira teve resultado negativo em ${monthName(month, locale)}.`,
          citations: [],
          intent: "negative_clients",
          refused: false,
          tool: "list_negative_clients",
        };
      }
      const answer = en
        ? `${negative.length} client(s) had a negative result in ${monthName(month, locale)}. ` +
          `Among the largest: ` +
          negative
            .slice(0, 5)
            .map((client) => `${client.investorName} (${this.signed(client.resultBrl, locale)})`)
            .join("; ") +
          "."
        : `${negative.length} cliente(s) tiveram resultado negativo em ${monthName(month, locale)}. ` +
          `Entre os maiores: ` +
          negative
            .slice(0, 5)
            .map((client) => `${client.investorName} (${this.signed(client.resultBrl, locale)})`)
            .join("; ") +
          ".";
      return {
        answer,
        citations: negative.slice(0, 5).map((client) => clientCitation(client, month, locale, client.resultBrl)),
        intent: "negative_clients",
        refused: false,
        tool: "list_negative_clients",
      };
    }

    if ((en ? /(fee|fees|cost|costs|charge)/ : /(taxa|taxas|custo|custos|tarifa)/).test(question)) {
      const total = clients.reduce((acc, client) => acc.plus(client.feesBrl), new Decimal(0));
      const top = [...clients].sort((a, b) => Number(b.feesBrl) - Number(a.feesBrl)).slice(0, 3);
      return {
        answer: en
          ? `The portfolio paid ${this.money(total, locale)} in fees in ${monthName(month, locale)}. ` +
            `The largest amounts were ${top.map((client) => `${client.investorName} (${this.money(client.feesBrl, locale)})`).join(", ")}.`
          : `A carteira pagou ${this.money(total, locale)} em taxas em ${monthName(month, locale)}. ` +
            `Os maiores valores foram ${top.map((client) => `${client.investorName} (${this.money(client.feesBrl, locale)})`).join(", ")}.`,
        citations: top.map((client) => clientCitation(client, month, locale, client.feesBrl)),
        intent: "fees",
        refused: false,
        tool: "get_fee_total",
      };
    }

    if ((en ? /(agency|agencies|sold|raised|contributions|ranking)/ : /(agencia|agencias|vendeu|captou|captacao|ranking)/).test(question)) {
      const ranking = await this.advisorRepository.listAgencyRanking(context.organizationId, month);
      const top = ranking[0];
      if (!top) {
        return this.refuse(en ? "There is no agency ranking for this month." : "Não há ranking de agências para este mês.", "no_ranking", []);
      }
      return {
        answer: en
          ? `In ${monthName(month, locale)}, the agency with the highest contributions was ${top.name}, with ${this.money(
              top.contributionsBrl,
              locale,
            )} in contributions and ${top.clients} clients. ` +
            `Its consolidated portfolio value is ${this.money(top.closingBrl, locale)}.`
          : `Em ${monthName(month, locale)}, a agência com maior captação foi ${top.name}, com ${this.money(
              top.contributionsBrl,
              locale,
            )} em aportes e ${top.clients} clientes. ` +
            `O patrimônio consolidado dela é ${this.money(top.closingBrl, locale)}.`,
        citations: [
          rankingCitation(
            top,
            en ? `Agency ranking · ${monthLabelEn(month)}` : `Ranking de agências · ${monthLabel(month)}`,
            locale,
          ),
        ],
        intent: "agency_ranking",
        refused: false,
        tool: "get_agency_ranking",
      };
    }

    if ((en ? /(advisor|advisors|ranking)/ : /(assessor|assessores|ranking)/).test(question)) {
      const ranking = await this.advisorRepository.listAdvisorRanking(context.organizationId, month);
      const top = ranking[0];
      if (!top) {
        return this.refuse(en ? "There is no advisor ranking for this month." : "Não há ranking de assessores para este mês.", "no_ranking", []);
      }
      return {
        answer: en
          ? `The advisor with the highest contributions in ${monthName(month, locale)} was ${top.name}, with ${this.money(
              top.contributionsBrl,
              locale,
            )} in contributions and ${top.clients} clients. ` +
            `Assets under management are ${this.money(top.closingBrl, locale)}.`
          : `O assessor com maior captação em ${monthName(month, locale)} foi ${top.name}, com ${this.money(
              top.contributionsBrl,
              locale,
            )} em aportes e ${top.clients} clientes. ` +
            `O patrimônio sob gestão é ${this.money(top.closingBrl, locale)}.`,
        citations: [
          rankingCitation(
            top,
            en ? `Advisor ranking · ${monthLabelEn(month)}` : `Ranking de assessores · ${monthLabel(month)}`,
            locale,
          ),
        ],
        intent: "advisor_ranking",
        refused: false,
        tool: "get_advisor_ranking",
      };
    }

    if ((en ? /(portfolio|aum|total|consolidated|assets)/ : /(patrimonio|aum|total|consolidado|carteira)/).test(question)) {
      const total = clients.reduce((acc, client) => acc.plus(client.closingBrl), new Decimal(0));
      const result = clients.reduce((acc, client) => acc.plus(client.resultBrl), new Decimal(0));
      const negative = clients.filter((client) => Number(client.resultBrl) < 0).length;
      return {
        answer: en
          ? `The consolidated portfolio in ${monthName(month, locale)} has ${this.money(total, locale)} in assets, ` +
            `${clients.length} clients, a result of ${this.signed(result, locale)} and ${negative} client(s) with a negative month.`
          : `A carteira consolidada em ${monthName(month, locale)} tem ${this.money(total, locale)} de patrimônio, ` +
            `${clients.length} clientes, resultado de ${this.signed(result, locale)} e ${negative} cliente(s) com mês negativo.`,
        citations: clients.slice(0, 2).map((client) => clientCitation(client, month, locale)),
        intent: "aum",
        refused: false,
        tool: "get_aum",
      };
    }

    const named = clients.find((client) => question.includes(normalize(client.investorName.split(" ")[0])));
    if (named) {
      return {
        answer: en
          ? `${named.investorName} has ${this.money(named.closingBrl, locale)} in ${monthName(month, locale)}. ` +
            `In the month, the result was ${this.signed(named.resultBrl, locale)}, with ${this.money(named.contributionsBrl, locale)} in contributions, ` +
            `${this.money(named.redemptionsBrl, locale)} in redemptions and ${this.money(named.feesBrl, locale)} in fees.`
          : `${named.investorName} tem ${this.money(named.closingBrl, locale)} em ${monthName(month, locale)}. ` +
            `No mês, o resultado foi ${this.signed(named.resultBrl, locale)}, com ${this.money(named.contributionsBrl, locale)} de aportes, ` +
            `${this.money(named.redemptionsBrl, locale)} de resgates e ${this.money(named.feesBrl, locale)} de taxas.`,
        citations: [clientCitation(named, month, locale)],
        intent: "client_summary",
        refused: false,
        tool: "get_client_summary",
      };
    }

    return {
      answer: en
        ? `Your portfolio has ${clients.length} clients in ${monthName(month, locale)}. ` +
          `Ask about negative clients, fees, consolidated assets or the agency ranking.`
        : `Sua carteira tem ${clients.length} clientes em ${monthName(month, locale)}. ` +
          `Pergunte sobre clientes negativos, taxas, patrimônio consolidado ou ranking de agências.`,
      citations: clients.slice(0, 2).map((client) => clientCitation(client, month, locale)),
      intent: "overview",
      refused: false,
      tool: "get_client_summary",
    };
  }

  private glossary(question: string, locale: Locale): string | null {
    if (/(cota|token|\bunit\b)/.test(question)) {
      return locale === "en"
        ? "A unit is the smallest fraction of a collective investment. When it is tokenized, that fraction gets a digital record that can be consulted and transferred within the rules of the structure. The token represents the unit, but does not by itself guarantee liquidity, return or protection against losses."
        : "Uma cota é a menor fração de um investimento coletivo. Quando ela é tokenizada, essa fração ganha um registro digital que pode ser consultado e transferido dentro das regras da estrutura. O token representa a cota, mas não garante, sozinho, liquidez, rentabilidade ou proteção contra perdas.";
    }
    if (/(custodia|custodiante|custody)/.test(question)) {
      return locale === "en"
        ? "Custody is the party that safekeeps and controls the assets on behalf of the investor. In a tokenized unit, the contract records ownership, but custody of the funds and compliance with the rules remain the responsibility of the structure and its service providers."
        : "Custódia é quem guarda e controla os ativos em nome do investidor. Na cota tokenizada, o contrato registra a titularidade, mas a custódia dos recursos e a observância das regras continuam sendo responsabilidades da estrutura e dos prestadores de serviço.";
    }
    if (/(risco|diversificar|diversificacao|risk|diversif)/.test(question)) {
      return locale === "en"
        ? "Risk is the possibility that the result differs from what was expected. Diversifying across currencies and assets reduces dependence on a single scenario, but does not eliminate losses. The statement separates the fund and FX effects so you can see where the result came from."
        : "Risco é a possibilidade de o resultado ser diferente do esperado. Diversificar entre moedas e ativos reduz a dependência de um único cenário, mas não elimina perdas. O extrato mostra o efeito do fundo e do câmbio separadamente para você entender de onde veio o resultado.";
    }
    return null;
  }

  private async citationsFor(
    portfolioId: string,
    months: string[],
    kind: "closing" | "fee" | "asset_effect" | "fx_effect" | "interaction",
    limit: number,
    locale: Locale,
  ): Promise<AssistantCitation[]> {
    const statements = await Promise.all(months.map((month) => this.investorRepository.findStatement(portfolioId, month)));
    const lines = statements.flatMap((statement, index) =>
      statement ? statement.lines.map((line) => ({ month: months[index], line })) : [],
    );
    const citations = lines
      .filter(({ line }) => line.kind === kind)
      .sort((a, b) => Math.abs(Number(b.line.amountBrl)) - Math.abs(Number(a.line.amountBrl)))
      .slice(0, limit)
      .map(({ month, line }) => this.lineCitation(month, line, locale));
    this.validateCitations(citations, statements, months);
    return citations;
  }

  private async citationsForKinds(
    portfolioId: string,
    months: string[],
    kinds: StatementLineDto["kind"][],
    limit: number,
    locale: Locale,
  ): Promise<AssistantCitation[]> {
    const statements = await Promise.all(months.map((month) => this.investorRepository.findStatement(portfolioId, month)));
    const lines = statements.flatMap((statement, index) =>
      statement ? statement.lines.map((line) => ({ month: months[index], line })) : [],
    );
    const citations = lines
      .filter(({ line }) => kinds.includes(line.kind))
      .sort((a, b) => Math.abs(Number(b.line.amountBrl)) - Math.abs(Number(a.line.amountBrl)))
      .slice(0, limit)
      .map(({ month, line }) => this.lineCitation(month, line, locale));
    this.validateCitations(citations, statements, months);
    return citations;
  }

  private validateCitations(
    citations: AssistantCitation[],
    statements: Array<{ lines: StatementLineDto[] } | null>,
    months: string[],
  ): void {
    const linesByMonth = new Map(
      months.map((month, index) => [month, statements[index]?.lines ?? []]),
    );

    for (const citation of citations) {
      if (citation.kind !== "statement_line") continue;
      const lines = linesByMonth.get(citation.month);
      if (!lines) throw new CitationIntegrityError("missing", citation.lineNumber);
      resolveNumberedLine(lines, citation.lineNumber);
    }
  }

  private lineCitation(month: string, line: StatementLineDto, locale: Locale): AssistantCitation {
    return {
      kind: "statement_line",
      month,
      lineNumber: line.lineNumber,
      label:
        locale === "en"
          ? `Statement ${monthLabelEn(month)} · line ${line.lineNumber}`
          : `Extrato ${monthLabel(month)} · linha ${line.lineNumber}`,
      amountBrl: line.amountBrl,
      description: localizeLine(line, locale).description,
    };
  }
}
