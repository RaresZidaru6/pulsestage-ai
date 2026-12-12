# Design: design-system-motion

## Direcție vizuală: „clean festival”
- Fundal Day: `#F6F5FF` (lavandă foarte deschisă), carduri albe cu umbră moale (`0 1px 2px rgb(30 27 75 / .06), 0 8px 24px rgb(30 27 75 / .08)`), raze de 20–24 px, mult spațiu alb.
- Accent principal: violet electric `#5B4BDB`; secundar roz neon `#FF4D8D` (CTA, „live”); stări: liber `#12B886`, mediu `#F59F00`, aglomerat `#F03E3E`, închis `#868E96`.
- Night: fundal `#0E0B24`, carduri `#17133A` cu bordură `rgb(255 255 255 / .06)`, accentele cu 10% mai luminoase și glow subtil pe elementele „live”.
- Header translucid (`backdrop-filter: blur(16px)`, cu fallback opac).
- Cifrele (ocupare, minute, procente) în Space Grotesk, `font-variant-numeric: tabular-nums`.
- Iconițe: `lucide-react` (există deja), stroke 1.75.

## Limbaj de mișcare
| Token | Valoare | Folosire |
|---|---|---|
| `--dur-fast` | 120 ms | hover, press |
| `--dur-base` | 200 ms | fade, culoare |
| `--dur-slow` | 320 ms | tab-uri, sheet |
| `spring.snappy` | stiffness 420, damping 32 | butoane, indicator nav |
| `spring.soft` | stiffness 260, damping 28 | sheet, toast |
| `ease-out` | cubic-bezier(.2,.8,.2,1) | intrări |

Micro-interacțiuni obligatorii:
1. **Press**: `scale(.97)` pe butoane și carduri atinse.
2. **Bottom nav**: indicatorul alunecă (`layoutId`); iconița activă face un mic bounce.
3. **Tab-uri**: conținutul intră cu `opacity 0→1, y 8→0` (320 ms); la ieșire, fade scurt.
4. **Toast**: intră de sus cu spring; stiva se reașază cu layout animation; swipe lateral = închidere.
5. **Bottom sheet**: drag cu velocity; peste 30% din înălțime se închide; fundalul face fade.
6. **AnimatedNumber**: procentele animă între valori (spring, 600 ms), nu sar.
7. **LivePulse**: punct „live” cu inel care pulsează (CSS keyframes, nu JS).
8. **Skeleton**: shimmer la prima încărcare (max 1,2 s, apoi conținut).
9. **ForecastBand**: banda intervalului se desenează de la stânga la dreapta (`pathLength`).
10. **Haptic** (`navigator.vibrate(12)`) la alertele critice, doar dacă e suportat și nu e reduced-motion.

## Reguli
- Animăm doar `transform` și `opacity` (excepție: `pathLength` pe SVG).
- Maxim 2 animații simultane în același viewport.
- `MotionConfig reducedMotion="user"` la rădăcina aplicației.

## Proprietate fișiere
ux-motion-designer: `Frontend/src/ui/**`, `Frontend/src/styles/**`, `Frontend/src/assets/**`. Nu atinge `App.tsx` (îl deține frontend-engineer); expune componente și un `ThemeProvider`.

## Note de implementare (ux-motion-designer)
- Tokenii folosesc prefixul `--ps-*` (nu se ciocnesc cu variabilele din `index.css`); `base.css` e limitat la `.ps-ui`/`.ps-page`, deci UI-ul existent nu se schimba. Tema se aplică prin `data-theme` pe `<html>` (`initTheme()` înainte de primul render; preferința `ps.theme` în localStorage: `system` | `day` | `night`).
- Fonturile: `styles/fonts.css` declară doar subseturile latin + latin-ext (acoperă ă â î ș ț) din pachetele `@fontsource-variable/*`, fără CDN.
- Hover/press folosesc un overlay cu `opacity` (nu tranziții de culoare), ca să respecte regula „doar transform/opacity”. Bara de progres se animă cu `translateX`, nu cu `width`.
- `MotionProvider` = `MotionConfig reducedMotion="user"` + `LazyMotion` cu `domMax` (layout + drag) încărcat async (chunk separat, ~40 kB gzip). `/?ui=preview` poate forța reduced motion (`data-motion="reduce"` oprește pulsul și shimmer-ul).
- Culorile „liber” și „mediu” din Day nu trec 3:1/4,5:1 ca text pe alb, deci pentru text se folosesc variantele `*-ink`; culoarea de umplere rămâne pentru puncte/bare, mereu însoțite de text.
- Contrast (WCAG, calculat): Day text/fond 15,99 · muted/fond 7,23 · buton primar alb pe #5B4BDB 6,04 · buton live #1E1B4B pe #FF4D8D 5,10 · accent-text 7,74; Night text/fond 15,66 (suprafață) · muted 8,61 · buton primar alb pe #6F5FEA 4,67 · buton live 5,99 · accent-text 7,63. Insigne (ink pe tinta 14%): min. 4,52 (Day, aglomerat) și 6,63 (Night).
