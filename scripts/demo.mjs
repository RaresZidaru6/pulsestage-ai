// Punct unic pentru „npm run demo”: alege scriptul de pornire potrivit sistemului și transmite argumentele.
// Fără dependențe npm. Windows: scripts/start.ps1 (ex. npm run demo -- -Dev). Linux/macOS: scripts/start.sh (ex. npm run demo -- --dev).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const isWindows = process.platform === 'win32';
const args = process.argv.slice(2);

const child = isWindows
  ? spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(here, 'start.ps1'), ...args], { stdio: 'inherit' })
  : spawn('sh', [path.join(here, 'start.sh'), ...args], { stdio: 'inherit' });

child.on('error', (err) => {
  console.error(`EROARE: nu pot porni scriptul de pornire (${err.message}).`);
  process.exit(1);
});

child.on('exit', (code) => process.exit(code ?? 1));
