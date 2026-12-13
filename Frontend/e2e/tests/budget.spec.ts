import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '..', '..', 'dist');

/** Buget: 250 kB gzip = 250 000 octeți (kB zecimal, valoarea cea mai strictă). */
const BUDGET_GZIP_BYTES = 250_000;

test.skip(({ isMobile }) => isMobile, 'bugetul se măsoară o singură dată (proiectul desktop)');

test('bundle-ul aplicației participantului < 250 kB gzip', () => {
  const indexPath = path.join(dist, 'index.html');
  expect(fs.existsSync(indexPath), 'lipsește Frontend/dist/index.html: rulează npx vite build').toBeTruthy();

  const html = fs.readFileSync(indexPath, 'utf8');
  // Scripturile și preload-urile JS referite direct de index.html (cele încărcate la start).
  const refs = [...new Set([...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]))];
  expect(refs.length, 'index.html nu referă niciun bundle JS').toBeGreaterThan(0);

  const rows = refs.map((ref) => {
    const gz = zlib.gzipSync(fs.readFileSync(path.join(dist, ref)), { level: 9 }).length;
    return { ref, gz };
  });
  const total = rows.reduce((sum, r) => sum + r.gz, 0);

  const report = rows.map((r) => `${r.ref}: ${r.gz} B`).join('\n') + `\nTOTAL gzip: ${total} B (${(total / 1000).toFixed(1)} kB), buget ${BUDGET_GZIP_BYTES} B`;
  test.info().annotations.push({ type: 'bundle', description: report });
  console.log(`[buget] ${report}`);

  expect(total, `bundle peste buget:\n${report}`).toBeLessThan(BUDGET_GZIP_BYTES);
});
