# Tasks: add-explorer-badge

## 1. Logică și UI
- [x] 1.1 (frontend-engineer) `src/lib/badges.ts`: reguli locale, persistență în localStorage, test
- [x] 1.2 (ux-motion-designer, făcut în lotul frontend) insigna cu 3 niveluri și animație de deblocare
- [x] 1.3 (backend-engineer) parametru „rata de respectare cu stimul” în simulare, raportat ca ipoteză
  - Stare: `explorer_compliance_uplift` (0..0,3, implicit 0) crește rata reală de respectare din simulare; raportat în `params` și în `params.assumptions` cu prefixul „IPOTEZĂ”.

## 2. Verificare
- [ ] 2.1 tsc/build/lint verzi; pytest verde; niciun request cu progresul insignei
