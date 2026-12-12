import { Frame, type IllustrationProps } from './Frame'

/** Ajutor: trusa de prim ajutor cu cruce, unde radio si inimioara. Fara personaje. */
export function HelpIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {() => (
        <>
          <path d="M104 92 v-10 a8 8 0 0 1 8 -8 h16 a8 8 0 0 1 8 8 v10" className="nf s-ink" strokeWidth="6" />
          <rect x="66" y="90" width="108" height="66" rx="14" className="f-high" />
          <rect x="66" y="90" width="108" height="14" rx="7" className="f-surf" opacity="0.18" />
          <rect x="108" y="108" width="24" height="40" rx="5" className="f-surf" />
          <rect x="100" y="116" width="40" height="24" rx="5" className="f-surf" />
          <path d="M170 70 a22 22 0 0 1 22 22 M170 56 a36 36 0 0 1 36 36" className="nf s-live" strokeWidth="3" opacity="0.7" />
          <circle cx="170" cy="92" r="4" className="f-live" />
          <path d="M62 66 c-9 -8 -2 -19 5 -14 c7 -5 14 6 5 14 l-5 5 z" className="f-live" />
          <circle cx="54" cy="104" r="2.4" className="f-acc" />
          <circle cx="196" cy="126" r="2.4" className="f-acc" />
        </>
      )}
    </Frame>
  )
}
