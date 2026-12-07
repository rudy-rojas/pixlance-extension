/** Resolves the active UI language in extension contexts (background and pages). */
import { api } from '../browser/api';
import {
  createTranslator,
  resolveLanguage,
  type Language,
  type LanguagePreference,
  type Translator,
} from './i18n';

export function activeLanguage(preference: LanguagePreference): Language {
  return resolveLanguage(preference, api.i18n.getUILanguage());
}

export function translatorFor(preference: LanguagePreference): Translator {
  return createTranslator(activeLanguage(preference));
}
