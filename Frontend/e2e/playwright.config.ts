import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(here, '..');
const backendDir = path.resolve(here, '..', '..', 'backend');

// Porturi dedicate testelor, ca să nu intre în conflict cu serverele de dezvoltare.
const API_PORT = 8101;
const WEB_PORT = 5273;
// Build de producție servit cu `vite preview`: aici e activ service worker-ul (doar în PROD).
const PREVIEW_PORT = 5274;

export default defineConfig({
  testDir: './tests',
  // Un singur worker: backend-ul are stare globală partajată (scenarii admin).
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'ro-RO',
    trace: 'retain-on-failure',
    actionTimeout: 10_000,
  },
  projects: [
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    {
      name: 'desktop',
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: `py -m uvicorn main:app --port ${API_PORT}`,
      cwd: backendDir,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      // Limitatorul de cereri (ex. 5 /api/help pe IP) e testat în pytest; aici e oprit ca suita să nu se blocheze singură.
      env: { STORAGE: 'memory', GEMINI_API_KEY: '', GOOGLE_API_KEY: '', ADMIN_PIN: '', RATE_LIMIT_ENABLED: 'false' },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: frontendDir,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PULSESTAGE_API_PORT: String(API_PORT) },
    },
    {
      command: `npx vite build && npx vite preview --port ${PREVIEW_PORT} --strictPort`,
      cwd: frontendDir,
      url: `http://localhost:${PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { PULSESTAGE_API_PORT: String(API_PORT) },
    },
  ],
});
