/**
 * Bonul de coadă, păstrat DOAR în sessionStorage (dispare la închiderea tab-ului).
 * Tokenul e un secret al bonului: nu se scrie în localStorage și nu se trimite în evenimente.
 */
const TICKET_KEY = 'pulsestage.ticket.v1'

export interface StoredTicket {
  token: string
  number: number
  zoneId: string
}

export function loadStoredTicket(): StoredTicket | null {
  try {
    const raw = window.sessionStorage.getItem(TICKET_KEY)
    if (raw === null) return null
    const v = JSON.parse(raw) as Partial<StoredTicket>
    if (typeof v.token === 'string' && typeof v.number === 'number' && typeof v.zoneId === 'string') {
      return { token: v.token, number: v.number, zoneId: v.zoneId }
    }
    return null
  } catch {
    return null
  }
}

export function saveStoredTicket(ticket: StoredTicket | null): void {
  try {
    if (ticket === null) window.sessionStorage.removeItem(TICKET_KEY)
    else window.sessionStorage.setItem(TICKET_KEY, JSON.stringify(ticket))
  } catch {
    // Stocarea nu e disponibilă: bonul rămâne doar în memorie.
  }
}
