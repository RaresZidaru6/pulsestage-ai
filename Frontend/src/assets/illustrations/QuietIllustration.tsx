import { Frame, type IllustrationProps } from './Frame'

const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [62, 56, 2.2],
  [92, 40, 1.6],
  [176, 48, 2],
  [196, 82, 1.5],
  [52, 94, 1.5],
]

/** Liniste: luna, stele, dealuri line si casti cu unde sonore estompate. */
export function QuietIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {() => (
        <>
          <path d="M150 44 a22 22 0 1 0 22 30 a17 17 0 0 1 -22 -30 Z" className="f-mid" />
          {STARS.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className="f-surf" />
          ))}
          <path d="M20 150 Q70 104 128 140 Q172 112 220 150 V160 H20 Z" className="f-acc" opacity="0.35" />
          <path d="M20 156 Q84 124 140 152 Q184 132 220 156 V162 H20 Z" className="f-acc" opacity="0.6" />
          <path d="M92 118 a28 28 0 0 1 56 0" className="nf s-ink" strokeWidth="6" />
          <rect x="84" y="114" width="14" height="26" rx="7" className="f-live" />
          <rect x="142" y="114" width="14" height="26" rx="7" className="f-live" />
          <path d="M70 124 q-6 8 0 16 M60 118 q-10 14 0 28 M170 124 q6 8 0 16 M180 118 q10 14 0 28" className="nf s-acc" strokeWidth="2.5" opacity="0.45" />
        </>
      )}
    </Frame>
  )
}
