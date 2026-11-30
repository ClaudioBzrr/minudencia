import { Navigate, Route, Routes } from "react-router-dom";
import { DemoGate } from "@/components/demo-gate";
import { RouteTransition } from "@/components/route-transition";
import { AdvisorPage } from "@/pages/advisor";
import { AuditPage } from "@/pages/audit";
import { InvestorDashboardPage } from "@/pages/investor";
import { LandingPage } from "@/pages/landing";
import { StatementPage } from "@/pages/statement";

export function AppRoutes() {
  return (
    <RouteTransition>
      {(location) => (
        <Routes location={location}>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/app"
            element={
              <DemoGate role="investor">
                <InvestorDashboardPage />
              </DemoGate>
            }
          />
          <Route
            path="/app/extrato/:month"
            element={
              <DemoGate role="investor">
                <StatementPage />
              </DemoGate>
            }
          />
          <Route
            path="/assessor"
            element={
              <DemoGate role="advisor">
                <AdvisorPage mode="advisor" />
              </DemoGate>
            }
          />
          <Route
            path="/gestor"
            element={
              <DemoGate role="manager">
                <AdvisorPage mode="manager" />
              </DemoGate>
            }
          />
          <Route
            path="/auditoria"
            element={
              <DemoGate>
                <AuditPage />
              </DemoGate>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </RouteTransition>
  );
}
