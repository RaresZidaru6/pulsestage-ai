import { expect, type Browser, type Page, type APIRequestContext } from '@playwright/test';

export const API = 'http://127.0.0.1:8101';

/** Aduce backend-ul la starea inițială (seed) înaintea fiecărui test. */
export async function resetBackend(request: APIRequestContext): Promise<void> {
  const res = await request.post(`${API}/api/admin/reset`);
  expect(res.ok()).toBeTruthy();
}

/**
 * Sare peste prezentarea de la prima rulare (flag în localStorage), fără să suprascrie
 * o alegere existentă. Rulează înaintea fiecărei navigări.
 */
export async function skipOnboarding(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const key = 'pulsestage.prefs.v2';
    if (!window.localStorage.getItem(key)) {
      window.localStorage.setItem(key, JSON.stringify({ onboardingDone: true, mapVariant: 'vector', locationId: null }));
    }
  });
}

/** Tab-urile din bara de jos (aceleași pe mobil și desktop): Acum, Chat, Hartă, Program. */
export async function goTo(page: Page, tab: 'Acum' | 'Chat' | 'Hartă' | 'Program'): Promise<void> {
  const nav = page.getByRole('navigation', { name: 'Navigare principală' });
  await nav.getByRole('button', { name: new RegExp(`^${tab}`) }).click();
}

/** Așteaptă ca aplicația să fie conectată la backend (indicatorul „Live”). */
export async function waitLive(page: Page): Promise<void> {
  await expect(page.locator('.ps-conn').getByText('Live', { exact: true })).toBeVisible();
}

/** Panoul organizatorului, servit de backend (build-ul Vite din `Frontend/dist`). */
export const ADMIN_URL = `${API}/admin`;
export const STAFF_URL = `${API}/staff`;

/** Deschide dashboard-ul într-un context desktop separat (fără PIN: mod demo). */
export async function openAdmin(browser: Browser): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO' });
  const page = await context.newPage();
  await page.goto(ADMIN_URL);
  await expect(page.getByRole('tablist')).toBeVisible();
  return { page, close: () => context.close() };
}

/** Rulează o comandă din paleta Ctrl+K (după text, apoi după eticheta exactă a opțiunii). */
export async function runPalette(page: Page, query: string, label: string): Promise<void> {
  await page.getByRole('button', { name: 'Paleta de comenzi, Ctrl+K' }).click();
  const box = page.getByRole('combobox', { name: 'Caută o comandă' });
  await expect(box).toBeVisible();
  await box.fill(query);
  await page.getByRole('option').filter({ hasText: label }).first().click();
}

/** Citește un JSON de la API și întoarce corpul tipat (fără `any`). */
export async function getJson<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${API}${path}`);
  expect(res.ok(), `GET ${path}`).toBeTruthy();
  return (await res.json()) as T;
}

/**
 * Alertele participantului: stiva arată doar prima alertă, restul sunt sub „+N”. Verifică un text
 * extinzând stiva doar dacă alerta nu e vizibilă (fără sleep: așteptare pe condiție).
 */
export async function expectParticipantAlert(page: Page, text: string, timeout = 5_000): Promise<void> {
  const region = page.getByRole('region', { name: 'Alerte active' });
  const item = region.getByText(text, { exact: false }).first();
  const more = region.locator('.ps-alert__more');
  // Stiva se poate reconstrui după o alertă nouă (și își pierde starea „extins”), deci redeschidem
  // la fiecare încercare a condiției, nu o singură dată.
  await expect
    .poll(
      async () => {
        if ((await item.count()) > 0) return true;
        if ((await more.count()) > 0 && (await more.getAttribute('aria-expanded')) === 'false') {
          await more.click({ timeout: 2_000 }).catch(() => undefined);
        }
        return false;
      },
      { timeout, intervals: [200, 400, 800] },
    )
    .toBe(true);
  await expect(item).toBeVisible({ timeout });
}
