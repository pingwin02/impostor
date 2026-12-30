import { PL_TRANSLATIONS } from "./i18n/pl.js";
import { EN_TRANSLATIONS } from "./i18n/en.js";

const TRANSLATIONS = {
  pl: PL_TRANSLATIONS,
  en: EN_TRANSLATIONS
};

const POLISH_ORPHAN_RE = /(?<=^|[\s(„"—–-])([aiouwzAIOUWZ]) +(?=\S)/g;

export function fixOrphans(text, lang) {
  return lang === "pl" ? String(text).replace(POLISH_ORPHAN_RE, "$1\u00A0") : String(text);
}

export function createTranslator(lang) {
  const safeLang = lang === "en" ? "en" : "pl";
  const dict = TRANSLATIONS[safeLang];
  return function t(key, vars = {}) {
    const parts = key.split(".");
    let cur = dict;
    for (const part of parts) {
      cur = cur ? cur[part] : undefined;
    }
    if (typeof cur !== "string") {
      return key;
    }
    const resolved = cur.replace(/\{(\w+)\}/g, (_, name) => (vars[name] !== undefined ? String(vars[name]) : ""));
    return fixOrphans(resolved, safeLang);
  };
}
