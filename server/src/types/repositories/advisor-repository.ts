import type { ClientRow, RankingRow } from "@/types/domain/demo";

export type AdvisorScope = {
  organizationId: string;
  advisorId?: string;
  agencyId?: string;
};

export type IAdvisorRepository = {
  listClients: (scope: AdvisorScope, month: string) => Promise<ClientRow[]>;
  listAgencyRanking: (organizationId: string, month: string) => Promise<RankingRow[]>;
  listAdvisorRanking: (organizationId: string, month: string) => Promise<RankingRow[]>;
};
