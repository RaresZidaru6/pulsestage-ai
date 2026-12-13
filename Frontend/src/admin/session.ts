/** Tokenul de admin stă doar în sessionStorage (se șterge la închiderea tabului). */
const KEY = 'ps-admin-token'

export const readToken = (): string | null => {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export const saveToken = (token: string): void => {
  try {
    window.sessionStorage.setItem(KEY, token)
  } catch {
    /* mod privat fără storage: sesiunea rămâne doar în memorie */
  }
}

export const clearToken = (): void => {
  try {
    window.sessionStorage.removeItem(KEY)
  } catch {
    /* nimic de șters */
  }
}
