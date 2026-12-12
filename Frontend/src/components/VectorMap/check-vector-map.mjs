// Test de geometrie: fiecare zone.id din data/zones.json trebuie sa aiba forma in src/data/vectorMap.ts.
// Rulare: node src/components/VectorMap/check-vector-map.mjs  (din Frontend/; Node >= 22.6 cu type stripping)
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { missingVectorZones, VECTOR_ZONES } from '../../data/vectorMap.ts'

const seedPath = fileURLToPath(new URL('../../../../data/zones.json', import.meta.url))
const zones = JSON.parse(readFileSync(seedPath, 'utf8')).zones
const ids = zones.map((z) => z.id)
const off = zones.filter((z) => VECTOR_ZONES[z.id] && (VECTOR_ZONES[z.id].center.x !== z.coordinates.x || VECTOR_ZONES[z.id].center.y !== z.coordinates.y)).map((z) => z.id)
const missing = missingVectorZones(ids)
const bad = Object.values(VECTOR_ZONES).filter((z) => !z.path.startsWith('M') || !Number.isFinite(z.center.x) || !Number.isFinite(z.center.y))
if (missing.length > 0 || bad.length > 0 || off.length > 0) {
  console.error(`vectorMap: zone fara forma: [${missing.join(', ')}]; forme invalide: [${bad.map((z) => z.id).join(', ')}]; centru diferit de coordinates: [${off.join(', ')}]`)
  process.exit(1)
}
console.log(`vectorMap: OK, ${ids.length} zone din seed au forma (${ids.join(', ')}).`)
