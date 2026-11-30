import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { demoApi } from "@/services/demo-api";
import type { DemoContext, DemoProfile } from "@/types/demo";

type DemoContextData = {
  profile: DemoContext | null;
  profiles: DemoProfile[];
  loading: boolean;
  enter: (profileKey: string) => Promise<DemoContext>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const Context = createContext<DemoContextData>({} as DemoContextData);

export function homeForRole(role: DemoContext["role"]): string {
  if (role === "advisor") return "/assessor";
  if (role === "manager") return "/gestor";
  return "/app";
}

const SESSION_HINT = "glina-demo-session";

function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT) === "1";
  } catch {
    return false;
  }
}

function setSessionHint(active: boolean): void {
  try {
    if (active) localStorage.setItem(SESSION_HINT, "1");
    else localStorage.removeItem(SESSION_HINT);
  } catch {
    // ignore storage restrictions
  }
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<DemoContext | null>(null);
  const [profiles, setProfiles] = useState<DemoProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!hasSessionHint()) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const me = await demoApi.me();
      setProfile(me);
      setSessionHint(true);
    } catch {
      setProfile(null);
      setSessionHint(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await demoApi.profiles();
        if (alive) setProfiles(list);
      } catch {
        // The landing still works without the public profile list.
      }
      await refresh();
      if (!alive) return;
    })();
    return () => {
      alive = false;
    };
  }, [refresh]);

  const enter = useCallback(async (profileKey: string) => {
    await demoApi.enter(profileKey);
    setSessionHint(true);
    const me = await demoApi.me();
    setProfile(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    await demoApi.logout().catch(() => undefined);
    setSessionHint(false);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({ profile, profiles, loading, enter, logout, refresh }),
    [profile, profiles, loading, enter, logout, refresh],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDemo() {
  return useContext(Context);
}
