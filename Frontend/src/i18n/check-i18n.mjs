// Verifică dicționarele de traduceri: fiecare cheie din ro există în en (și invers),
// aceiași parametri {nume} în ambele limbi, valori nevide și diacritice corecte (ș, ț cu virgulă).
// Rulare: node --experimental-strip-types src/i18n/check-i18n.mjs
import { ro } from './ro.ts'
import { en } from './en.ts'

const errors = []
const roKeys = Object.keys(ro)
const enKeys = Object.keys(en)
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

for (const key of roKeys) {
  if (!(key in en)) {
    errors.push(`lipsește din en: ${key}`)
    continue
  }
  if (placeholders(ro[key]) !== placeholders(en[key])) {
    errors.push(`parametri diferiți în ${key}: ro={${placeholders(ro[key])}} en={${placeholders(en[key])}}`)
  }
  if (en[key].trim() === '') errors.push(`valoare goală în en: ${key}`)
  if (/[şţŞŢ]/.test(ro[key])) errors.push(`cedilă în loc de virgulă în ro: ${key}`)
}

for (const key of enKeys) {
  if (!(key in ro)) errors.push(`în en, dar nu în ro: ${key}`)
}

if (errors.length > 0) {
  console.error(`i18n: ${errors.length} probleme:`)
  for (const message of errors) console.error(`  - ${message}`)
  process.exit(1)
}
console.log(`i18n: ${roKeys.length} chei în ro, același set în en.`)
