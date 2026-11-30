import type { AuditResponse } from "@/types/domain/demo";

export type IAuditRepository = {
  getAudit: (organizationId: string) => Promise<AuditResponse>;
};
