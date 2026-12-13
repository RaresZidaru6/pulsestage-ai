import type { ApiErrorKind } from '../../lib/api/client'

/** Zona din lista de alegere (din datele festivalului). */
export interface GroupZoneOption {
  id: string
  name: string
}

/** Props pentru sheet-ul „Grupul meu”: doar date deja traduse sau numerice. */
export interface GroupScreenProps {
  open: boolean
  onClose: () => void
  /** Codul grupului (6 caractere); `null` dacă dispozitivul nu e într-un grup. */
  code: string | null
  /** Zona aleasă de dispozitiv, `null` până la prima alegere. */
  zoneId: string | null
  zones: ReadonlyArray<GroupZoneOption>
  /** Câți membri sunt în grup (ultima citire), `null` până la prima citire. */
  memberCount: number | null
  /** Membrii pe zone, pentru insigna „n aici”. */
  zoneCounts: Readonly<Record<string, number>>
  /** Punctul de întâlnire propus: numele zonei și minutele totale de mers. */
  meeting: { name: string; minutes: number } | null
  pending: boolean
  /** Eroarea ultimei acțiuni (text tradus în container). */
  error: ApiErrorKind | null
  onCreate: () => void
  onJoin: (code: string) => void
  onChooseZone: (zoneId: string) => void
  onLeave: () => void
}
