import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API, STAFF_URL, goTo, openAdmin, resetBackend, skipOnboarding, waitLive } from './helpers';

const here = path.dirname(fileURLToPath(import.meta.url));
/** Capturile pentru PR: docs/screenshots/ (la rădăcina repo-ului). */
const OUT = path.resolve(here, '..', '..', '..', 'docs', 'screenshots');

function outPath(name: string): string {
  fs.mkdirSync(OUT, { recursive: true });
  return path.join(OUT, name);
}

// Aplicația participantului: Day și Night, pe mobil (proiectul mobile) și pe desktop.
for (const theme of ['day', 'night'] as const) {
  test(`captură aplicație (${theme})`, async ({ page, request }, testInfo) => {
    await resetBackend(request);
    await skipOnboarding(page);
    await page.addInitScript((t) => window.localStorage.setItem('ps.theme', t), theme);
    await page.goto('/');
    await waitLive(page);
    await goTo(page, 'Acum');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.screenshot({ path: outPath(`app-${theme}-${testInfo.project.name}.png`), animations: 'disabled' });
  });
}

test('captură dashboard organizator (desktop)', async ({ browser, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'dashboard-ul se capturează pe desktop');
  await resetBackend(request);
  expect((await request.post(`${API}/api/admin/scenarios/saturate-main`)).ok()).toBeTruthy();
  expect((await request.post(`${API}/api/admin/evaluate`)).ok()).toBeTruthy();
  const admin = await openAdmin(browser);
  try {
    await expect(admin.page.locator('.ad-rec').first()).toBeVisible();
    await admin.page.screenshot({ path: outPath('dashboard-desktop.png'), animations: 'disabled' });
  } finally {
    await admin.close();
  }
});

test('captură interfață staff (mobil)', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'staff se capturează pe telefon');
  await resetBackend(request);
  await page.goto(STAFF_URL);
  await expect(page.locator('body')).toBeVisible();
  await page.screenshot({ path: outPath('staff-mobile.png'), animations: 'disabled' });
});
