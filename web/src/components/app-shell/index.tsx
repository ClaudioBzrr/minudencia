import { Link, useNavigate } from "react-router-dom";
import { homeForRole, useDemo } from "@/contexts/demo-context";

type Active = "app" | "advisor" | "manager" | "audit";

export function AppShell({ active, children }: { active: Active; children: React.ReactNode }) {
  const { profile, profiles, enter, logout } = useDemo();
  const navigate = useNavigate();

  if (!profile) return <>{children}</>;

  const primary =
    profile.role === "advisor"
      ? { path: "/assessor", label: "Carteira" }
      : profile.role === "manager"
        ? { path: "/gestor", label: "Visão geral" }
        : { path: "/app", label: "Meu extrato" };

  const onSwitch = async (key: string) => {
    if (!key || key === profile.demoKey) return;
    const next = await enter(key);
    navigate(homeForRole(next.role));
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Ir para o conteúdo</a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={homeForRole(profile.role)} className="brand" aria-label="Extrato que se explica — início">
            <span className="brand-mark" aria-hidden="true">
              E
            </span>
            <span>
              <span className="brand-name">Extrato que se explica</span>
              <span className="brand-sub">Hacklab Glina 2026</span>
            </span>
          </Link>

          <nav className="topnav" aria-label="Navegação principal">
            <Link to={primary.path} aria-current={active === (profile.role === "advisor" ? "advisor" : profile.role === "manager" ? "manager" : "app") ? "page" : undefined}>
              {primary.label}
            </Link>
            <Link to="/auditoria" aria-current={active === "audit" ? "page" : undefined}>
              Auditoria
            </Link>
          </nav>

          <div className="profile-menu">
            <span className="demo-badge">Dados fictícios</span>
            <label className="sr-only" htmlFor="profile-switcher">
              Trocar perfil da demonstração
            </label>
            <select
              id="profile-switcher"
              className="select"
              value={profile.demoKey}
              onChange={(event) => void onSwitch(event.target.value)}
            >
              {profiles.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.displayName} · {item.role === "investor" ? "investidor" : item.role === "advisor" ? "assessor" : "gestor"}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="app-main" id="main" tabIndex={-1}>{children}</main>

      <footer className="app-footer">
        <div className="container">
          <span>Protótipo independente · dados 100% fictícios · não é recomendação de investimento.</span>
          <span>Hacklab Glina 2026 · Desafio 3</span>
        </div>
      </footer>
    </div>
  );
}
