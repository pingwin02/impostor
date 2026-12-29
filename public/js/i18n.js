import { PL_TRANSLATIONS } from "./i18n/pl.js";
import { EN_TRANSLATIONS } from "./i18n/en.js";

const TRANSLATIONS = {
  pl: PL_TRANSLATIONS,
  en: EN_TRANSLATIONS
};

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
    return cur.replace(/\{(\w+)\}/g, (_, name) => (vars[name] !== undefined ? String(vars[name]) : ""));
  };
}
