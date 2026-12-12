import { Frame, type IllustrationProps } from './Frame'

const STRIPES = [0, 1, 2, 3, 4, 5]

/** Mancare: stand cu copertina in dungi, bol aburind, pahar si ghirlanda de beculete. */
export function FoodIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {() => (
        <>
          <path d="M44 56 Q120 84 196 56" className="nf s-ink" strokeWidth="1.5" opacity="0.5" />
          {[62, 90, 120, 150, 178].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 72 : 70} r="3.6" className={i % 2 ? 'f-live' : 'f-mid'} />
          ))}
          <rect x="66" y="88" width="5" height="58" rx="2" className="f-ink" />
          <rect x="169" y="88" width="5" height="58" rx="2" className="f-ink" />
          {STRIPES.map((i) => (
            <g key={i}>
              <rect x={56 + i * 21.3} y="86" width="21.3" height="20" className={i % 2 ? 'f-surf' : 'f-acc'} />
              <circle cx={66.65 + i * 21.3} cy="106" r="10.65" className={i % 2 ? 'f-surf' : 'f-acc'} />
            </g>
          ))}
          <rect x="56" y="82" width="128" height="8" rx="4" className="f-ink" />
          <rect x="62" y="126" width="116" height="34" rx="8" className="f-surf" />
          <rect x="62" y="122" width="116" height="9" rx="4.5" className="f-ink" />
          <path d="M88 122 a16 12 0 0 1 32 0 Z" className="f-mid" />
          <path d="M92 108 q-5 -8 0 -14 q5 -6 0 -12 M104 108 q-5 -8 0 -14 q5 -6 0 -12" className="nf s-ink" strokeWidth="2" opacity="0.35" />
          <path d="M138 122 l3 -24 h20 l3 24 Z" className="f-live" />
          <rect x="138" y="96" width="26" height="5" rx="2.5" className="f-ink" />
          <path d="M150 96 l6 -12" className="nf s-ink" strokeWidth="2.5" />
          <rect x="76" y="136" width="88" height="6" rx="3" className="f-surf2" />
        </>
      )}
    </Frame>
  )
}
