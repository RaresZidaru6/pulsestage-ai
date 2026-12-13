/** Valorile slider-elor din tab-ul Simulare (penetrare, respectare, stimul Explorer). */
export interface SimParamsValue {
  /** 0..1 */
  penetration: number
  /** 0..1, sau null = rata ascunsă din seed. */
  compliance: number | null
  /** 0..0,3 (ipoteză). */
  uplift: number
}

export const DEFAULT_SIM_PARAMS: SimParamsValue = { penetration: 1, compliance: null, uplift: 0 }
