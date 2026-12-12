# Tasks: modernize-participant-ux

## 1. Contracte de ecran (frontend-engineer, primul)
- [ ] 1.1 `*.types.ts` pentru Now, Chat, Map, Lineup, Onboarding, Help (props ale view-urilor)
- [ ] 1.2 Containerele care leagă datele existente (`useLiveState`, alocare, ajutor, plan) de props

## 2. View-uri (ux-motion-designer, în paralel după 1.1)
- [ ] 2.1 NowScreen: „Urmează” cu countdown, „Cel mai liber acum”, butoane rapide, alerte
- [ ] 2.2 ChatScreen: bule animate, indicator de scriere, carduri, sugestii
- [ ] 2.3 MapScreen: pin-uri animate, strat Aglomerație, rută animată, bottom sheet cu ForecastBand
- [ ] 2.4 LineupScreen: layout animations, conflicte, timeline „Traseul tău”
- [ ] 2.5 Onboarding (3 ecrane) + HelpSheet în doi pași + empty states + skeleton-uri
- [ ] 2.6 BottomNav cu 4 tab-uri și tranziții direcționale; setări cu Day/Night

## 3. Integrare (frontend-engineer)
- [ ] 3.1 Înlocuiește UI-ul vechi în `App.tsx`; componentele vechi rămân în `src/legacy/` până trec testele, apoi rămân neimportate (nu se șterg)
- [ ] 3.2 Lazy loading pentru hartă; verificarea bugetului de bundle

## 4. Opțional (se taie primul dacă nu e timp)
- [ ] 4.1 Confetti discret la „Plan complet fără suprapuneri”
- [ ] 4.2 Tranziții de pagină cu View Transitions API unde e suportat (progressive enhancement)

## 5. Verificare
- [ ] 5.1 Toate testele e2e existente trec; testele noi pentru tab-ul Acum
- [ ] 5.2 Reduced-motion: niciun element nu animă transform peste 120 ms
- [ ] 5.3 Capturi de ecran Day/Night pe mobil pentru PR
