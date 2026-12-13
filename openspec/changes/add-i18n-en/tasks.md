# Tasks: add-i18n-en

## 1. Infrastructură (frontend-engineer)
- [x] 1.1 `src/i18n/` cu `ro.ts`, `en.ts`, `useT()`, comutator persistent, detecție inițială
- [x] 1.2 Test de completitudine a cheilor (`node --experimental-strip-types src/i18n/check-i18n.mjs`)

## 2. Texte
- [x] 2.1 (ux-motion-designer) view-urile folosesc `useT()` (ecranele participantului; `components/` și `ui/` rămân în română, nu sunt în lotul meu)
- [ ] 2.2 (backend-engineer) NU e în lotul meu, rămâne nebifat: `lang` opțional la `/api/chat` + fallback EN

## 3. Verificare
- [x] 3.1 tsc/build/lint verzi; e2e: comutare EN pe tab-ul Acum
