import { Frame, type IllustrationProps } from './Frame'

/** Offline: nor cu semnal Wi-Fi stins si bara diagonala. */
export function OfflineIllustration(props: IllustrationProps) {
  return (
    <Frame {...props}>
      {() => (
        <>
          <path d="M70 128 H162 a26 26 0 0 0 4 -51.6 A38 38 0 0 0 94 70 A29 29 0 0 0 70 128 Z" className="f-surf s-ink" strokeWidth="3" strokeLinejoin="round" />
          <path d="M96 100 a34 34 0 0 1 48 0 M105 109 a21 21 0 0 1 30 0" className="nf s-acc" strokeWidth="5" opacity="0.4" />
          <circle cx="120" cy="118" r="4.5" className="f-acc" opacity="0.4" />
          <path d="M82 58 L162 138" className="nf s-surf" strokeWidth="12" />
          <path d="M82 58 L162 138" className="nf s-high" strokeWidth="6" />
          <circle cx="48" cy="64" r="2.4" className="f-live" />
          <circle cx="196" cy="58" r="2" className="f-acc" />
          <circle cx="188" cy="112" r="2.4" className="f-live" />
        </>
      )}
    </Frame>
  )
}
