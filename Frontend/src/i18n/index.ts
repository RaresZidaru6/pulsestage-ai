/**
 * Limba interfeței participantului: RO (implicit) și EN. Alegerea se păstrează local (fără date personale);
 * la prima rulare se ia din `navigator.language`. Textele se iau prin `useT()` în componente
 * și prin `tr()` în cod care nu e componentă (formatări, mesaje de eroare).
 */
import { useCallback, useSyncExternalStore } from 'react'
import { loadJson, saveJson } from '../lib/storage'
import { en } from './en'
import { ro, type MessageKey } from './ro'

export type { MessageKey }
export type Lang = 'ro' | 'en'
export type Vars = Record<string, string | number>
export type TFn = (key: MessageKey, vars?: Vars) => string

const STORAGE_KEY = 'pulsestage.lang.v1'
const DICTS: Record<Lang, Record<MessageKey, string>> = { ro, en }

/** Engleza doar dacă browserul e în engleză; orice altceva rămâne româna (implicit). */
export function detectLang(language: string | undefined): Lang {
  return language !== undefined && language.toLowerCase().startsWith('en') ? 'en' : 'ro'
}

function readStored(): Lang | null {
  const value = loadJson<unknown>(STORAGE_KEY, null)
  return value === 'ro' || value === 'en' ? value : null
}

let current: Lang = readStored() ?? detectLang(typeof navigator !== 'undefined' ? navigator.language : undefined)
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return current
}

export function setLang(next: Lang): void {
  if (next === current) return
  current = next
  saveJson(STORAGE_KEY, next)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Traducere cu variabile `{nume}`. Cheia lipsă nu există la tipuri, deci nu ajunge aici. */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const template = DICTS[lang][key]
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (whole: string, name: string) => (name in vars ? String(vars[name]) : whole))
}

/** Traducere pentru cod care nu e componentă; folosește limba curentă. */
export const tr: TFn = (key, vars) => translate(current, key, vars)

/** Localul pentru ore și date („21:30”). */
export const localeOf = (lang: Lang): string => (lang === 'en' ? 'en-GB' : 'ro-RO')

export interface TranslationHook {
  t: TFn
  lang: Lang
  setLang: (lang: Lang) => void
}

/** Textele și comutatorul de limbă. Componenta se reface la schimbarea limbii. */
export function useT(): TranslationHook {
  const lang = useSyncExternalStore(subscribe, getLang, getLang)
  const t = useCallback<TFn>((key, vars) => translate(lang, key, vars), [lang])
  return { t, lang, setLang }
}
