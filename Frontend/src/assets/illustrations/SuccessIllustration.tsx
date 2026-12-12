import { Frame, type IllustrationProps } from './Frame'

const CONFETTI: ReadonlyArray<readonly [number, number, number, string]> = [
  [50, 56, 25, 'f-live'],
  [70, 36, -20, 'f-mid'],
  [176, 40, 35, 'f-acc'],
  [196, 70, -30, 'f-live'],
  [44, 108, -35, 'f-acc'],
  [200, 118, 20, 'f-mid'],
  [92, 28, 50, 'f-free'],
  [150, 26, -45, 'f-live'],
]

/** Succes: bifa intr-un cerc cu gradient, inel concentric si confetti. */
export function SuccessIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {(uid) => (
        <>
          <defs>
            <linearGradient id={`${uid}-ok`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" className="stop-free" />
              <stop offset="1" className="stop-acc" />
            </linearGradient>
          </defs>
          <circle cx="120" cy="92" r="58" className="nf s-free" strokeWidth="3" opacity="0.3" />
          <circle cx="120" cy="92" r="44" fill={`url(#${uid}-ok)`} />
          <path d="M98 93 l16 16 l30 -34" className="nf s-surf" strokeWidth="9" />
          {CONFETTI.map(([x, y, rot, cls]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="9" height="5" rx="2" className={cls} transform={`rotate(${rot} ${x + 4.5} ${y + 2.5})`} />
          ))}
          <circle cx="60" cy="80" r="2.4" className="f-surf" />
          <circle cx="184" cy="104" r="2.4" className="f-surf" />
        </>
      )}
    </Frame>
  )
}
