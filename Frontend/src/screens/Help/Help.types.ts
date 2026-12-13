export type HelpKind = 'medical' | 'security' | 'lost'

/** Etapa fluxului în doi pași: alegere → confirmare → trimis. */
export type HelpStage = 'choose' | 'confirm' | 'sent'

export interface HelpResultView {
  /** Codul de referință afișat utilizatorului. */
  code: string
  /** Momentul estimat al sosirii (epoch ms), pentru countdown. */
  etaAtMs: number
  etaMin: number
  /** Intervalul ETA; lipsa lui se afișează ca „–”. */
  etaLow?: number
  etaHigh?: number
}

export interface HelpSheetProps {
  open: boolean
  onClose: () => void
  stage: HelpStage
  kind: HelpKind | null
  /** Pasul 1: alege tipul de ajutor. */
  onChoose: (kind: HelpKind) => void
  /** Înapoi de la confirmare la alegere. */
  onBack: () => void
  /** Pasul 2: confirmă trimiterea. */
  onConfirm: () => void
  /** Trimite și zona (doar dacă utilizatorul bifează). */
  shareZone: boolean
  onShareZoneChange: (value: boolean) => void
  zoneName: string
  submitting: boolean
  error?: string | null
  result: HelpResultView | null
}
