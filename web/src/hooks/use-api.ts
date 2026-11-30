import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/i18n";

export function useApi<T>(loader: () => Promise<T>, deps: unknown[]) {
  const { locale } = useI18n();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    loader()
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : locale === "en" ? "Could not load." : "Erro ao carregar.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // The caller owns the dependency list; the loader is intentionally not one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, locale]);

  return { data, error, loading, reload };
}
