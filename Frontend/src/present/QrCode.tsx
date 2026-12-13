import { useMemo } from 'react'
import { buildQrModules, QUIET_ZONE } from './qr'

export interface QrCodeProps {
  value: string
  /** Latura în pixeli pe ecran. */
  size?: number
}

/** Cod QR în SVG, generat local. Culori fixe (negru pe alb) pentru citire din orice temă. */
export function QrCode({ value, size = 320 }: QrCodeProps) {
  const { count, path } = useMemo(() => buildQrModules(value), [value])
  const side = count + QUIET_ZONE * 2
  return (
    <svg
      viewBox={`0 0 ${side} ${side}`}
      width={size}
      height={size}
      role="img"
      aria-label={`Cod QR către ${value}`}
      className="present-qr"
    >
      <rect width={side} height={side} fill="#ffffff" />
      <path d={path} transform={`translate(${QUIET_ZONE} ${QUIET_ZONE})`} fill="#000000" />
    </svg>
  )
}
