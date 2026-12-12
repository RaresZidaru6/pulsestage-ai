import { Frame, type IllustrationProps } from './Frame'

const round = (n: number) => Math.round(n * 10) / 10

/** Puncte deterministe (LCG), dense in centru, ca sa nu difere intre randari. */
function crowdDots(count: number): Array<readonly [number, number, number]> {
  let seed = 7
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  return Array.from({ length: count }, () => {
    const angle = next() * Math.PI * 2
    const radius = Math.pow(next(), 0.7) * 56
    return [round(120 + Math.cos(angle) * radius), round(92 + Math.sin(angle) * radius * 0.82), round(2.6 + next() * 1.4)] as const
  })
}

const DOTS = crowdDots(40)

/** Aglomeratie: harta de caldura si multime densa de puncte, cu indicator de nivel. */
export function CrowdIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {(uid) => (
        <>
          <defs>
            <radialGradient id={`${uid}-heat`}>
              <stop offset="0" className="stop-high" stopOpacity="0.55" />
              <stop offset="1" className="stop-high" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="120" cy="94" rx="82" ry="64" fill={`url(#${uid}-heat)`} />
          <ellipse cx="120" cy="92" rx="66" ry="54" className="nf s-ink" strokeWidth="1.5" strokeDasharray="3 5" opacity="0.4" />
          <g className="f-ink" opacity="0.85">
            {DOTS.map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <rect x="150" y="30" width="58" height="26" rx="13" className="f-high" />
          <rect x="161" y="40" width="5" height="6" rx="2" className="f-surf" />
          <rect x="170" y="37" width="5" height="12" rx="2" className="f-surf" />
          <rect x="179" y="34" width="5" height="18" rx="2" className="f-surf" />
        </>
      )}
    </Frame>
  )
}
