import { useLayoutEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { homeForRole, useDemo } from "@/contexts/demo-context";
import { LanguageSwitch, useI18n } from "@/i18n";

type Active = "app" | "advisor" | "manager" | "audit";

export function AppShell({ active, children }: { active: Active; children: React.ReactNode }) {
  const { profile, profiles, enter, logout } = useDemo();
  const { pick } = useI18n();
  const navigate = useNavigate();
  const topbarRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const topbar = topbarRef.current;
    if (!topbar) return;
    const setHeight = () => {
      document.documentElement.style.setProperty(
        "--app-topbar-h",
        `${Math.round(topbar.getBoundingClientRect().height)}px`,
      );
    };
    setHeight();
    const observer = new ResizeObserver(setHeight);
    observer.observe(topbar);
    window.addEventListener("resize", setHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", setHeight);
      document.documentElement.style.removeProperty("--app-topbar-h");
    };
  }, [profile]);

  if (!profile) return <>{children}</>;

  const primary =
    profile.role === "advisor"
      ? { path: "/assessor", label: pick("Carteira", "Portfolio") }
      : profile.role === "manager"
        ? { path: "/gestor", label: pick("Visão geral", "Overview") }
        : { path: "/app", label: pick("Meu extrato", "My statement") };

  const roleLabel = (role: string) =>
    role === "investor"
      ? pick("investidor", "investor")
      : role === "advisor"
        ? pick("assessor", "advisor")
        : pick("gestor", "manager");

  const onSwitch = async (key: string) => {
    if (key === "__logout") {
      await logout();
      navigate("/");
      return;
    }
    if (!key || key === profile.demoKey) return;
    const next = await enter(key);
    navigate(homeForRole(next.role));
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        {pick("Ir para o conteúdo", "Skip to content")}
      </a>
      <header className="topbar" ref={topbarRef}>
        <div className="topbar-inner">
          <Link to={homeForRole(profile.role)} className="brand">
            <img
              className="brand-mark"
              src="/logo-mark.svg"
              alt=""
              aria-hidden="true"
              width="36"
              height="36"
            />
            <span>
              <span className="brand-name">Minudência</span>
              <span className="brand-sub">Hacklab Glina 2026</span>
            </span>
          </Link>

          <nav className="topnav" aria-label={pick("Navegação principal", "Main navigation")}>
            <Link
              to={primary.path}
              aria-current={
                active ===
                (profile.role === "advisor" ? "advisor" : profile.role === "manager" ? "manager" : "app")
                  ? "page"
                  : undefined
              }
            >
              {primary.label}
            </Link>
            <Link to="/auditoria" aria-current={active === "audit" ? "page" : undefined}>
              {pick("Auditoria", "Audit")}
            </Link>
          </nav>

          <div className="profile-menu">
            <LanguageSwitch />
            <span className="demo-badge">
              <span className="demo-badge__full">{pick("Dados fictícios", "Fictional data")}</span>
              <span className="demo-badge__short">{pick("Fictício", "Fictional")}</span>
            </span>
            <label className="sr-only" htmlFor="profile-switcher">
              {pick("Perfil e sessão", "Profile and session")}
            </label>
            <select
              id="profile-switcher"
              className="select select--profile"
              value={profile.demoKey}
              onChange={(event) => void onSwitch(event.target.value)}
            >
              {profiles.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.displayName.split(" ")[0]} · {roleLabel(item.role)}
                </option>
              ))}
              <option value="__logout">{pick("Sair", "Sign out")}</option>
            </select>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              {pick("Sair", "Sign out")}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main" id="main" tabIndex={-1}>
        {children}
      </main>

      <footer className="app-footer">
        <div className="container">
          <span>
            {pick(
              "Minudência · protótipo independente · dados 100% fictícios · não é recomendação de investimento.",
              "Minudência · independent prototype · 100% fictional data · not investment advice.",
            )}
          </span>
          <span>{pick("Hacklab Glina 2026 · Desafio 3", "Hacklab Glina 2026 · Challenge 3")}</span>
        </div>
      </footer>
    </div>
  );
}
