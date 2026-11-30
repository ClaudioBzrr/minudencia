import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setFormatLocale } from "@/utils/format";

export type Locale = "pt" | "en";

const STORAGE_KEY = "minudencia.locale";

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  pick: <T>(pt: T, en: T) => T;
};

const I18nContext = createContext<I18nValue | null>(null);

function readInitialLocale(): Locale {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "pt";
  } catch {
    return "pt";
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const initial = readInitialLocale();
    setFormatLocale(initial);
    return initial;
  });

  useEffect(() => {
    document.documentElement.lang = locale === "pt" ? "pt-BR" : "en";
    document.title =
      locale === "en"
        ? "Minudência — the statement that explains itself"
        : "Minudência — o extrato que se explica";
  }, [locale]);

  const value = useMemo<I18nValue>(() => {
    const setLocale = (next: Locale) => {
      setFormatLocale(next);
      setLocaleState(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Storage can be unavailable in private mode; the session still works.
      }
    };
    return {
      locale,
      setLocale,
      pick: (pt, en) => (locale === "en" ? en : pt),
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

export function LanguageSwitch({ label }: { label?: string }) {
  const { locale, setLocale, pick } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={label ?? pick("Idioma", "Language")}>
      <button
        type="button"
        aria-pressed={locale === "pt"}
        onClick={() => setLocale("pt")}
        lang="pt-BR"
      >
        PT
      </button>
      <button
        type="button"
        aria-pressed={locale === "en"}
        onClick={() => setLocale("en")}
        lang="en"
      >
        EN
      </button>
    </div>
  );
}
