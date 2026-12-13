import type { TabId } from './tabs'

/**
 * Autopilotul demo: declanșează scenariile în ordine și afișează subtitrări.
 * NU aprobă nimic: după fiecare pas cu recomandări așteaptă ca organizatorul să apese „Continuă”,
 * iar aprobarea o face el în coada de recomandări (tastele A / R).
 */
export interface AutopilotStep {
  id: string
  /** Scenariile (din `SCENARIOS`) lansate în pas; „simulation” deschide tab-ul Simulare. */
  scenarioIds: ReadonlyArray<string>
  simulation?: boolean
  /** Dacă true, autopilotul se oprește după pas până la „Continuă”. */
  awaitContinue: boolean
  subtitle: string
  tab: TabId
}

export const AUTOPILOT_STEPS: ReadonlyArray<AutopilotStep> = [
  {
    id: 'saturate',
    scenarioIds: ['saturate'],
    awaitContinue: true,
    tab: 'ops',
    subtitle: '1/4 · Main Stage se saturează și depășește pragul critic. Recomandările apar în coadă.',
  },
  {
    id: 'weather',
    scenarioIds: ['weather', 'headliner'],
    awaitContinue: true,
    tab: 'ops',
    subtitle: '2/4 · Alertă meteo și întârzierea headlinerului. Măsurile sunt propuse, nu aplicate.',
  },
  {
    id: 'medical',
    scenarioIds: ['medical'],
    awaitContinue: true,
    tab: 'ops',
    subtitle: '3/4 · Incident medical la Techno Tent: cererea de ajutor intră în triaj.',
  },
  {
    id: 'simulation',
    scenarioIds: [],
    simulation: true,
    awaitContinue: false,
    tab: 'simulation',
    subtitle: '4/4 · Simulare fără vs cu PulseStage. Rezultatele sunt calculate de model, nu măsurate.',
  },
]

export type AutopilotPhase = 'off' | 'running' | 'await' | 'done'

export const AUTOPILOT_HINT = 'Aprobarea rămâne manuală: A aprobă, R respinge, în coada de recomandări.'
