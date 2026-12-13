/**
 * Acces sigur la localStorage: orice eroare (mod privat, cotă plină, JSON stricat) întoarce valoarea implicită.
 * Nu se salvează date personale; aici intră doar preferințe și alegeri locale.
 */
export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Stocarea nu e disponibilă: aplicația continuă fără persistență.
  }
}
