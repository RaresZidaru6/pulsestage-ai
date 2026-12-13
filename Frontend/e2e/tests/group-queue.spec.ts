import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, goTo, resetBackend, skipOnboarding, waitLive } from './helpers';

test.beforeEach(async ({ request, page }) => {
  await resetBackend(request);
  await skipOnboarding(page);
});

/** Antetul cu PIN-ul de staff, doar dacă serverul cere autentificare. */
async function staffHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const health = await (await request.get(`${API}/api/health`)).json();
  if (!health.admin_auth) return {};
  const pin = process.env.ADMIN_PIN ?? '';
  test.skip(pin === '', 'Serverul cere PIN, dar ADMIN_PIN nu e setat.');
  const login = await request.post(`${API}/api/admin/login`, { data: { pin, role: 'staff' } });
  expect(login.ok()).toBeTruthy();
  return { Authorization: `Bearer ${(await login.json()).token}` };
}

test('grup: creezi, alegi zona și vezi punctul de întâlnire pe hartă', async ({ page, request }) => {
  await page.goto('/');
  await waitLive(page);

  await page.getByRole('button', { name: /Alege zona în care ești/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Creează grup' }).click();
  const code = (await dialog.locator('p.ps-num').first().innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  // Al doilea membru, anonim, prin API.
  const friend = await request.post(`${API}/api/groups/${code}/members`, {
    data: { client_id: 'cl_e2e_friend_01', zone_id: 'main_stage' },
  });
  expect(friend.ok()).toBeTruthy();

  await dialog.getByRole('button', { name: /Bar Central/ }).click();
  await expect(dialog.getByText(/circa \d+ min de mers/)).toBeVisible();

  await dialog.getByRole('button', { name: 'Închide', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await goTo(page, 'Hartă');
  await expect(page.getByText('Punct de întâlnire', { exact: true })).toBeVisible();
});

test('coadă: iei bon, personalul cheamă, apare toast-ul', async ({ page, request }) => {
  const headers = await staffHeaders(request);
  await page.goto('/');
  await waitLive(page);

  await page.getByRole('button', { name: 'Ia bon' }).click();
  await expect(page.getByText(/Bonul tău: nr\. \d+/)).toBeVisible();

  // Tokenul rămâne în sessionStorage, deci zona și numărul se citesc de acolo.
  const ticket = await page.evaluate(() => JSON.parse(window.sessionStorage.getItem('pulsestage.ticket.v1') ?? 'null'));
  expect(ticket).not.toBeNull();

  const advance = await request.post(`${API}/api/staff/queue/${ticket.zoneId}/advance`, { headers, data: {} });
  expect(advance.ok()).toBeTruthy();
  expect((await advance.json()).called_number).toBe(ticket.number);

  const toasts = page.getByRole('list', { name: 'Notificări' });
  await expect(toasts.getByText('Ți-a sosit rândul!')).toBeVisible();
});

test('comutare în engleză pe tab-ul Acum', async ({ page }) => {
  await page.goto('/');
  await waitLive(page);

  await page.getByRole('button', { name: 'Setări' }).click();
  await page.getByText('English', { exact: true }).click();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('heading', { name: 'My group' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Food queue' })).toBeVisible();
});
