"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ThemeMode = "light" | "dark";
export type LocaleCode = "vi" | "en";

interface ThemeLocaleContextValue {
  theme: ThemeMode;
  locale: LocaleCode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  toggleLocale: () => void;
  setLocale: (loc: LocaleCode) => void;
  t: (vi: string, en: string) => string;
}

const ThemeLocaleContext = createContext<ThemeLocaleContextValue>({
  theme: "light",
  locale: "vi",
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
  toggleLocale: () => {},
  setLocale: () => {},
  t: (vi) => vi,
});

export function ThemeLocaleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [locale, setLocaleState] = useState<LocaleCode>("vi");

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("tms_theme");
      const initialTheme: ThemeMode = savedTheme === "dark" ? "dark" : "light";
      setThemeState(initialTheme);
      document.documentElement.dataset.theme = initialTheme;

      const savedLocale = window.localStorage.getItem("tms_locale");
      const initialLocale: LocaleCode = savedLocale === "en" ? "en" : "vi";
      setLocaleState(initialLocale);
      document.documentElement.lang = initialLocale;
    } catch {
      document.documentElement.dataset.theme = "light";
      document.documentElement.lang = "vi";
    }
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    document.documentElement.dataset.theme = mode;
    try {
      window.localStorage.setItem("tms_theme", mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem("tms_theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setLocale = useCallback((loc: LocaleCode) => {
    setLocaleState(loc);
    document.documentElement.lang = loc;
    try {
      window.localStorage.setItem("tms_locale", loc);
    } catch {
      // ignore
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: LocaleCode = prev === "vi" ? "en" : "vi";
      document.documentElement.lang = next;
      try {
        window.localStorage.setItem("tms_locale", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const t = useCallback(
    (vi: string, en: string) => (locale === "en" ? en : vi),
    [locale],
  );

  const value = useMemo(
    () => ({
      theme,
      locale,
      isDark: theme === "dark",
      toggleTheme,
      setTheme,
      toggleLocale,
      setLocale,
      t,
    }),
    [theme, locale, toggleTheme, setTheme, toggleLocale, setLocale, t],
  );

  return (
    <ThemeLocaleContext.Provider value={value}>
      {children}
    </ThemeLocaleContext.Provider>
  );
}

export function useThemeLocale() {
  return useContext(ThemeLocaleContext);
}

export function ThemeLocaleControls({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { theme, locale, toggleTheme, toggleLocale, t } = useThemeLocale();
  const isLight = theme === "light";

  const btnHeight = compact ? 34 : 38;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? 5 : 6,
        flexShrink: 0,
      }}
    >
      {/* VI / EN Language Switcher */}
      <button
        type="button"
        onClick={toggleLocale}
        title={t(
          "Đang dùng Tiếng Việt — Bấm để chuyển sang Tiếng Anh (EN)",
          "Currently English — Click to switch to Vietnamese (VI)",
        )}
        aria-label={t("Đổi ngôn ngữ sang Tiếng Anh", "Switch language to Vietnamese")}
        style={{
          height: btnHeight,
          minWidth: compact ? 48 : 56,
          padding: compact ? "0 7px" : "0 10px",
          borderRadius: 8,
          border: "1px solid var(--tms-border)",
          background: "var(--tms-surface)",
          color: "var(--tms-text)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 5,
          fontSize: compact ? "0.72rem" : "0.76rem",
          fontWeight: 700,
          fontFamily: "var(--tms-font-mono)",
          letterSpacing: "0.04em",
          cursor: "pointer",
          transition:
            "background-color 150ms ease, border-color 150ms ease, color 150ms ease",
        }}
      >
        <svg
          width={compact ? "13" : "14"}
          height={compact ? "13" : "14"}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ color: "var(--tms-primary)", flexShrink: 0 }}
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
        <span>{locale === "vi" ? "VI" : "EN"}</span>
      </button>

      {/* Moon (when Light) / Sun (when Dark) Theme Switcher */}
      <button
        type="button"
        onClick={toggleTheme}
        title={
          isLight
            ? t("Chuyển sang giao diện Tối", "Switch to Dark theme")
            : t("Chuyển sang giao diện Sáng", "Switch to Light theme")
        }
        aria-label={
          isLight
            ? t("Bật giao diện tối", "Enable dark theme")
            : t("Bật giao diện sáng", "Enable light theme")
        }
        style={{
          width: btnHeight,
          height: btnHeight,
          padding: 0,
          borderRadius: 8,
          border: "1px solid var(--tms-border)",
          background: "var(--tms-surface)",
          color: isLight ? "var(--tms-text-secondary)" : "#FBBF24",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          flexShrink: 0,
          transition:
            "background-color 150ms ease, border-color 150ms ease, color 150ms ease",
        }}
      >
        {isLight ? (
          /* Moon icon when Light -> click to switch to Dark */
          <svg
            width={compact ? "16" : "17"}
            height={compact ? "16" : "17"}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
        ) : (
          /* Sun icon when Dark -> click to switch to Light */
          <svg
            width={compact ? "17" : "18"}
            height={compact ? "17" : "18"}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" />
            <path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
            <path d="m6.34 17.66-1.41 1.41" />
            <path d="m19.07 4.93-1.41 1.41" />
          </svg>
        )}
      </button>
    </div>
  );
}
