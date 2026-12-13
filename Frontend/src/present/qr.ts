import qrcode from 'qrcode-generator'

/** Modulele unui cod QR (true = pătrat negru), generate local. Nu se folosește niciun serviciu extern. */
export interface QrModules {
  /** Numărul de module pe latură (fără zona liniștită). */
  count: number
  /** Calea SVG pentru modulele întunecate, în coordonate de modul. */
  path: string
}

/** Zona liniștită din jurul codului, în module (standard: 4). */
export const QUIET_ZONE = 4

/** Construiește calea SVG a codului: segmente orizontale de module întunecate, comprimate per rând. */
export function buildQrModules(value: string): QrModules {
  const qr = qrcode(0, 'M')
  qr.addData(value, 'Byte')
  qr.make()
  const count = qr.getModuleCount()
  let path = ''
  for (let row = 0; row < count; row++) {
    let col = 0
    while (col < count) {
      if (!qr.isDark(row, col)) {
        col++
        continue
      }
      const start = col
      while (col < count && qr.isDark(row, col)) col++
      path += `M${start} ${row}h${col - start}v1h-${col - start}z`
    }
  }
  return { count, path }
}
