import { createContext, useContext } from "react";
import { getMessages, resolveLanguage, type Messages } from "./i18n";
import type { ResolvedLanguage } from "./types";

interface I18nContextValue {
  lang: ResolvedLanguage;
  t: Messages;
}

const defaultLang = resolveLanguage("auto");

export const I18nContext = createContext<I18nContextValue>({
  lang: defaultLang,
  t: getMessages(defaultLang),
});

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
