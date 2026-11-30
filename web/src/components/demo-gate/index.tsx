import { Navigate } from "react-router-dom";
import { homeForRole, useDemo } from "@/contexts/demo-context";
import { useI18n } from "@/i18n";
import type { AppRole } from "@/types/demo";

export function DemoGate({ role, children }: { role?: AppRole; children: React.ReactNode }) {
  const { profile, loading } = useDemo();
  const { pick } = useI18n();

  if (loading) {
    return (
      <div className="full-loading" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>{pick("Carregando a demonstração…", "Loading the demo…")}</p>
      </div>
    );
  }

  if (!profile) return <Navigate to="/" replace />;
  if (role && profile.role !== role) return <Navigate to={homeForRole(profile.role)} replace />;
  return <>{children}</>;
}
