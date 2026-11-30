import type { DemoProfile, DemoProfileKey } from "@/types/domain/demo";

export const DEMO_PROFILES: Record<DemoProfileKey, DemoProfile & { email: string }> = {
  marina: {
    key: "marina",
    email: "marina@demo.local",
    displayName: "Marina Costa",
    role: "investor",
    description: "Investidora iniciante, aportes mensais e um resgate no meio do ano.",
    route: "/app",
  },
  rafael: {
    key: "rafael",
    email: "rafael@demo.local",
    displayName: "Rafael Menezes",
    role: "investor",
    description: "Aporte único alto, exposição cambial e um resgate parcial.",
    route: "/app",
  },
  lucia: {
    key: "lucia",
    email: "lucia@demo.local",
    displayName: "Lúcia Ferraz",
    role: "investor",
    description: "Perfil conservador que usa resgates mensais como renda.",
    route: "/app",
  },
  ana: {
    key: "ana",
    email: "ana@demo.local",
    displayName: "Ana Ribeiro",
    role: "advisor",
    description: "Assessora da Aurora, com clientes de perfis diferentes.",
    route: "/assessor",
  },
  bruno: {
    key: "bruno",
    email: "bruno@demo.local",
    displayName: "Bruno Salles",
    role: "advisor",
    description: "Assessor da Meridiano, com a carteira da outra agência.",
    route: "/assessor",
  },
  carla: {
    key: "carla",
    email: "carla@demo.local",
    displayName: "Carla Nogueira",
    role: "manager",
    description: "Gestora que consolida as duas agências e compara captação.",
    route: "/gestor",
  },
};

export const DEMO_PROFILE_LIST: DemoProfile[] = Object.values(DEMO_PROFILES).map(
  ({ email: _email, ...profile }) => profile,
);

export function demoProfileByEmail(email: string): DemoProfile | null {
  const found = Object.values(DEMO_PROFILES).find((profile) => profile.email === email);
  if (!found) return null;
  const { email: _email, ...profile } = found;
  return profile;
}
