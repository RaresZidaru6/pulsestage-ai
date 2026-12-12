import { useId, type ReactNode } from 'react'
import './illustrations.css'

export interface IllustrationProps {
  /** Descriere accesibila. Fara ea, ilustratia e decorativa (aria-hidden). */
  title?: string
  className?: string
}

interface FrameProps extends IllustrationProps {
  /** Randeaza continutul; primeste prefixul unic pentru id-urile de gradient. */
  children: (uid: string) => ReactNode
  /** Cerc de fundal cu gradient de cer (implicit true). */
  backdrop?: boolean
}

/** Cadrul comun: viewBox 240x180, fundal cu gradient blând si „sol” eliptic. */
export function Frame({ title, className, children, backdrop = true }: FrameProps) {
  const uid = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 240 180"
      xmlns="http://www.w3.org/2000/svg"
      className={className ? `ps-ill ${className}` : 'ps-ill'}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="stop-a" />
          <stop offset="1" className="stop-b" />
        </linearGradient>
      </defs>
      {backdrop && (
        <>
          <circle cx="120" cy="88" r="76" fill={`url(#${uid}-sky)`} />
          <ellipse cx="120" cy="160" rx="96" ry="9" className="f-ground" />
        </>
      )}
      {children(uid)}
    </svg>
  )
}
