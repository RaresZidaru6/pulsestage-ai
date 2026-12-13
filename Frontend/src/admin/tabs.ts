/** Tab-urile dashboard-ului, în ordinea de lucru a organizatorului. */
export const TABS = [
  { id: 'ops', label: 'Operațiuni' },
  { id: 'decisions', label: 'Decision Log' },
  { id: 'incidents', label: 'Incidente' },
  { id: 'help', label: 'Ajutor' },
  { id: 'simulation', label: 'Simulare' },
  { id: 'reports', label: 'Rapoarte' },
  { id: 'controls', label: 'Controale' },
] as const

export type TabId = (typeof TABS)[number]['id']
