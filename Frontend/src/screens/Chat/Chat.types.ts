export type ChatAlertLevel = 'normal' | 'warning' | 'critical'

/** Card din răspunsul asistentului (clicabil spre hartă). */
export interface ChatCardView {
  title: string
  subtitle: string
  badge?: string
  zoneId?: string
}

export interface ChatMessageView {
  id: string
  sender: 'user' | 'ai'
  text: string
  /** Ora afișată, „21:30”. */
  time: string
  alertLevel?: ChatAlertLevel
  cards?: ChatCardView[]
  /** Zona evidențiată de asistent („Vezi pe hartă”). */
  highlightZoneId?: string | null
}

export interface ChatScreenProps {
  messages: ReadonlyArray<ChatMessageView>
  /** Asistentul „scrie”. */
  typing: boolean
  /** Textul din câmp (controlat, ca transcrierea vocală să-l poată completa). */
  draft: string
  onDraftChange: (value: string) => void
  onSend: (text: string) => void
  /** Sugestii contextuale (după oră și zonă). */
  suggestions: ReadonlyArray<string>
  onShowOnMap: (zoneId: string) => void
  /** Dictare vocală: dacă e false, butonul de microfon NU se randează. */
  voiceSupported: boolean
  listening: boolean
  onMicPress: () => void
  /** Eroare de dictare (ex. permisiune refuzată), afișată discret. */
  voiceError?: string | null
}
