import { Frame, type IllustrationProps } from './Frame'

const CROWD = [58, 78, 98, 120, 142, 162, 182]
const FLAGS = [52, 72, 92, 112, 132, 152, 172, 188]

/** Scena: podium cu arc, truss cu 3 proiectoare, fascicule de lumina, public din siluete abstracte. */
export function SceneIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {(uid) => (
        <>
          <defs>
            <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="stop-mid" stopOpacity="0.7" />
              <stop offset="1" className="stop-mid" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M38 40 Q120 62 202 40" className="nf s-ink" strokeWidth="1.5" opacity="0.5" />
          {FLAGS.map((x, i) => {
            const y = 40 + 22 * Math.sin(((x - 38) / 164) * Math.PI) * 0.5 + 6
            return <path key={x} d={`M${x} ${y - 4} l6 0 l-3 9 z`} className={i % 2 ? 'f-live' : 'f-acc'} />
          })}
          <path d="M70 124 V84 Q120 56 170 84 V124 Z" className="f-acc" />
          <path d="M84 124 V90 Q120 70 156 90 V124 Z" className="f-surf" opacity="0.2" />
          <rect x="48" y="122" width="144" height="14" rx="4" className="f-ink" />
          <rect x="60" y="74" width="120" height="6" rx="3" className="f-ink" />
          <path d="M88 80 L62 122 H114 Z" fill={`url(#${uid}-beam)`} />
          <path d="M120 80 L102 122 H138 Z" fill={`url(#${uid}-beam)`} />
          <path d="M152 80 L126 122 H178 Z" fill={`url(#${uid}-beam)`} />
          {[88, 120, 152].map((x) => (
            <circle key={x} cx={x} cy="82" r="5" className="f-mid" />
          ))}
          {CROWD.map((x, i) => (
            <g key={x} opacity={i % 2 ? 0.85 : 1}>
              <circle cx={x} cy={i % 2 ? 143 : 140} r="6" className="f-ink" />
              <ellipse cx={x} cy={i % 2 ? 158 : 156} rx="10" ry="8" className="f-ink" />
            </g>
          ))}
          <circle cx="52" cy="70" r="2" className="f-live" />
          <circle cx="190" cy="62" r="2.5" className="f-live" />
          <circle cx="200" cy="96" r="1.8" className="f-acc" />
        </>
      )}
    </Frame>
  )
}
