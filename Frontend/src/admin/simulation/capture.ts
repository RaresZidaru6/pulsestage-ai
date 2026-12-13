/**
 * Captură PNG a replay-ului, fără dependențe: SVG-urile hărților se copiază cu stilurile calculate inline,
 * se desenează pe canvas (scală 2×) și se descarcă. Totul rămâne local (fără date externe).
 */

const SVG_NS = 'http://www.w3.org/2000/svg'
const SCALE = 2

const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor'] as const

/** Copiază stilurile calculate din arborele original în clona lui (aceeași ordine a nodurilor). */
function inlineComputed(src: Element, dst: Element): void {
  const cs = getComputedStyle(src)
  const style = PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';')
  dst.setAttribute('style', style)
  const srcKids = Array.from(src.children)
  const dstKids = Array.from(dst.children)
  srcKids.forEach((child, i) => {
    const twin = dstKids[i]
    if (twin) inlineComputed(child, twin)
  })
}

export interface ReplayCaptureOptions {
  /** SVG-urile hărților, în ordinea afișării. */
  maps: SVGSVGElement[]
  /** Titlul pentru fiecare hartă (ex. „Fără PulseStage”). */
  titles: string[]
  /** Rândurile de sub hărți (ex. „Simulare · seed 42 · 150 min”, minutele). */
  caption: string[]
  filename: string
}

function viewBoxSize(svg: SVGSVGElement): { w: number; h: number } {
  const parts = (svg.getAttribute('viewBox') ?? '0 0 800 600').split(/\s+/).map(Number)
  return { w: parts[2] || 800, h: parts[3] || 600 }
}

/** Construiește SVG-ul compozit (hărțile una lângă alta + titluri + rânduri). */
function buildComposite(opts: ReplayCaptureOptions, bg: string, fg: string): { svg: SVGSVGElement; width: number; height: number } {
  const sizes = opts.maps.map(viewBoxSize)
  const mapW = Math.max(...sizes.map((s) => s.w))
  const mapH = Math.max(...sizes.map((s) => s.h))
  const gap = 40
  const pad = 32
  const titleH = 56
  const captionH = 28 * opts.caption.length + 16
  const width = pad * 2 + mapW * opts.maps.length + gap * (opts.maps.length - 1)
  const height = pad + titleH + mapH + captionH + pad

  const root = document.createElementNS(SVG_NS, 'svg')
  root.setAttribute('xmlns', SVG_NS)
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  root.setAttribute('viewBox', `0 0 ${width} ${height}`)

  const bgRect = document.createElementNS(SVG_NS, 'rect')
  bgRect.setAttribute('width', String(width))
  bgRect.setAttribute('height', String(height))
  bgRect.setAttribute('fill', bg)
  root.appendChild(bgRect)

  opts.maps.forEach((map, i) => {
    const x = pad + i * (mapW + gap)
    const title = document.createElementNS(SVG_NS, 'text')
    title.setAttribute('x', String(x))
    title.setAttribute('y', String(pad + 26))
    title.setAttribute('font-size', '24')
    title.setAttribute('font-weight', '700')
    title.setAttribute('fill', fg)
    title.textContent = opts.titles[i] ?? ''
    root.appendChild(title)

    const clone = map.cloneNode(true) as SVGSVGElement
    inlineComputed(map, clone)
    const { w, h } = viewBoxSize(map)
    clone.setAttribute('x', String(x))
    clone.setAttribute('y', String(pad + titleH))
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    clone.removeAttribute('class')
    root.appendChild(clone)
  })

  opts.caption.forEach((line, i) => {
    const t = document.createElementNS(SVG_NS, 'text')
    t.setAttribute('x', String(pad))
    t.setAttribute('y', String(pad + titleH + mapH + 28 + i * 28))
    t.setAttribute('font-size', '18')
    t.setAttribute('fill', fg)
    t.textContent = line
    root.appendChild(t)
  })

  return { svg: root, width, height }
}

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Imaginea nu a putut fi desenată.'))
    img.src = url
  })

/** Descarcă PNG-ul replay-ului. Aruncă o eroare cu mesaj românesc dacă browserul nu poate. */
export async function downloadReplayPng(opts: ReplayCaptureOptions): Promise<void> {
  const body = getComputedStyle(document.body)
  const bg = body.backgroundColor && body.backgroundColor !== 'rgba(0, 0, 0, 0)' ? body.backgroundColor : '#ffffff'
  const fg = body.color || '#111111'
  const { svg, width, height } = buildComposite(opts, bg, fg)

  const xml = new XMLSerializer().serializeToString(svg)
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = width * SCALE
    canvas.height = height * SCALE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvasul nu este disponibil în acest browser.')
    ctx.scale(SCALE, SCALE)
    ctx.drawImage(img, 0, 0, width, height)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('PNG-ul nu a putut fi generat.')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(png)
    link.download = opts.filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } finally {
    URL.revokeObjectURL(url)
  }
}
