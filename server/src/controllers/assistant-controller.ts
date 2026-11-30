import { Request, Response } from "express";
import { parseLocale } from "@/i18n/labels";
import type { AskAssistantService } from "@/services/assistant-service/ask-assistant-service";

export class AssistantController {
  constructor(private readonly assistantService: AskAssistantService) {}

  async ask(req: Request, res: Response) {
    try {
      if (!req.demo) return res.status(401).json({ message: "Unauthorized" });
      const locale = parseLocale(req.body?.locale);
      const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
      if (question.length < 2 || question.length > 500) {
        return res.status(400).json({ message: locale === "en" ? "Invalid question." : "Pergunta inválida." });
      }
      const month = typeof req.body?.month === "string" ? req.body.month : undefined;
      const answer = await this.assistantService.execute(req.demo, question, month, locale);
      return res.json(answer);
    } catch (err) {
      return res.status(400).json({ message: err instanceof Error ? err.message : "Assistant error" });
    }
  }
}
