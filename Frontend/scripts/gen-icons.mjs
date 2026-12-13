// Generează iconițele PWA (PNG) fără dependențe: rasterizare proprie + zlib din Node.
// Rulare (din Frontend/): node scripts/gen-icons.mjs
// Ieșire: public/icons/icon-192.png, icon-512.png, icon-maskable-512.png
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(here, '..', 'public', 'icons')

const ACCENT = [91, 75, 219] // --ps-accent (#5b4bdb)
const WHITE = [255, 255, 255]
const SUPERSAMPLE = 4

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

/** Pixel (x,y) în [0,S): true dacă e în forma de fundal (pătrat rotunjit sau tot ecranul pentru maskable). */
function inBackground(x, y, S, maskable) {
  if (maskable) return true
  const r = S * 0.22
  const cx = Math.min(Math.max(x, r), S - r)
  const cy = Math.min(Math.max(y, r), S - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

/** Glif: inel + punct central („puls”). În zona sigură (80%) și pentru maskable. */
function inGlyph(x, y, S) {
  const cx = S / 2
  const cy = S / 2
  const d2 = (x - cx) ** 2 + (y - cy) ** 2
  const dot = S * 0.1
  const ringOuter = S * 0.3
  const ringInner = S * 0.245
  return d2 <= dot * dot || (d2 <= ringOuter * ringOuter && d2 >= ringInner * ringInner)
}

function render(S, maskable) {
  const raw = Buffer.alloc((S * 4 + 1) * S)
  const samples = SUPERSAMPLE * SUPERSAMPLE
  for (let y = 0; y < S; y++) {
    const rowStart = y * (S * 4 + 1)
    raw[rowStart] = 0 // filtru „None”
    for (let x = 0; x < S; x++) {
      let bg = 0
      let fg = 0
      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const px = x + (sx + 0.5) / SUPERSAMPLE
          const py = y + (sy + 0.5) / SUPERSAMPLE
          if (inBackground(px, py, S, maskable)) {
            bg++
            if (inGlyph(px, py, S)) fg++
          }
        }
      }
      const o = rowStart + 1 + x * 4
      const alpha = bg / samples
      const glyph = bg > 0 ? fg / bg : 0
      // Fundal transparent în afara formei; glif alb peste accent.
      raw[o] = Math.round(ACCENT[0] + (WHITE[0] - ACCENT[0]) * glyph)
      raw[o + 1] = Math.round(ACCENT[1] + (WHITE[1] - ACCENT[1]) * glyph)
      raw[o + 2] = Math.round(ACCENT[2] + (WHITE[2] - ACCENT[2]) * glyph)
      raw[o + 3] = Math.round(255 * alpha)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(S, 0)
  ihdr.writeUInt32BE(S, 4)
  ihdr[8] = 8 // profunzime pe canal
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(outDir, { recursive: true })
const targets = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]
for (const [name, size, maskable] of targets) {
  writeFileSync(resolve(outDir, name), render(size, maskable))
  console.log(`scris ${name} (${size}x${size}${maskable ? ', maskable' : ''})`)
}
