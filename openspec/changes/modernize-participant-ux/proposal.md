# Proposal: modernize-participant-ux

## Why
Aplicația participantului e primul lucru pe care juriul îl ține în mână (QR → telefon). Trebuie să pară un produs real: curată, rapidă, cu animații care comunică „live”, și să ducă utilizatorul spre valoare în ≤ 3 atingeri: unde merg acum, ce urmează, cum evit coada.

## What Changes
- Migrarea ecranelor pe componentele din `design-system-motion` (fără să se piardă funcționalitate).
- **Ecran „Acum”** (tab nou, implicit; cele trei tab-uri existente rămân): card „Urmează în programul tău” cu countdown animat, „Cel mai liber acum” (3 zone, cu `AnimatedNumber` și sparkline), alertele, butoanele rapide „Mâncare / Băuturi / Toalete / Liniște” (alocare pe capacitate).
- **Onboarding** în 3 ecrane, sărit dacă a mai fost văzut: ce face aplicația, alegerea zonei, acordul pentru contribuția anonimă (opt-in explicit). Ilustrațiile vin din design system.
- **Hartă**: pin-uri animate (scale-in, „pulse” doar pe alerte), stratul „Aglomerație” cu tranziție de culoare, ruta desenată animat pe hartă (polilinie cu `pathLength` între centrele zonelor), fișa zonei ca bottom sheet cu drag, prognoza ca `ForecastBand`.
- **Program**: listă cu layout animations (adăugare/scoatere), conflictele evidențiate cu „shake” discret, „Traseul tău” ca timeline vertical cu pauzele marcate.
- **Chat**: bule care apar cu spring, indicator de scriere animat, cardurile din răspuns clicabile, sugestii contextuale (după oră și zonă).
- **Alerte**: `ToastStack` (o alertă vizibilă + „+N”), swipe pentru închidere, haptic la critice.
- **Ajutor discret**: `Sheet` cu confirmare în doi pași (anti-apăsare accidentală), stare de succes cu ilustrație și ETA cu countdown.
- **Skeleton-uri** la prima încărcare; **empty states** ilustrate (fără concerte salvate, offline, nicio alertă).
- Comutator Day/Night în meniul de setări (nou, accesibil din antet).

## Ce NU se schimbă
Logica de date, contractele, funcționalitățile existente (chat, hartă, program, suprapuneri, ajutor, alocare, offline), textele în română.

## Impact
`Frontend/src/App.tsx` și componentele noi de ecran (`Frontend/src/screens/**`), pe două felii fără suprapunere de fișiere: vizual (ux-motion-designer, `components/**`, `screens/**/*.view.tsx`) și logică/stare (frontend-engineer, `App.tsx`, `hooks/**`, `lib/**`, `screens/**/*.container.tsx`).
