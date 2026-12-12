import { expect, type Page, type APIRequestContext } from '@playwright/test';

export const API = 'http://127.0.0.1:8101';

/** Aduce backend-ul la starea inițială (seed) înaintea fiecărui test. */
export async function resetBackend(request: APIRequestContext): Promise<void> {
  const res = await request.post(`${API}/api/admin/reset`);
  expect(res.ok()).toBeTruthy();
}

/** Pe mobil vederile sunt file în bara de jos; pe desktop sunt toate vizibile. */
export async function goTo(page: Page, tab: 'Asistent' | 'Hartă' | 'Program'): Promise<void> {
  // Pe desktop bara de jos poate lipsi sau nu conține toate filele.
  const btn = page.getByRole('navigation', { name: 'Navigare' }).getByRole('button', { name: new RegExp(`^${tab}`) });
  if ((await btn.count()) > 0 && (await btn.isVisible())) await btn.click();
}

/** Așteaptă ca aplicația să fie conectată la backend (indicatorul „Live”). */
export async function waitLive(page: Page): Promise<void> {
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
}

/** Închide alertele inițiale (pe mobil acoperă conținutul și interceptează atingerile). */
export async function dismissToasts(page: Page): Promise<void> {
  const close = page.getByRole('alert').getByRole('button', { name: 'Închide' });
  while ((await close.count()) > 0) await close.first().click();
}
