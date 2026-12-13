import { expect, test, type Page } from '@playwright/test';
import { goTo, resetBackend, skipOnboarding, waitLive } from './helpers';

// Build de producție (service worker-ul e activ doar în PROD), servit cu `vite preview` pe portul 5274.
test.use({ baseURL: 'http://localhost:5274' });

/** Încarcă pagina, apoi o reîncarcă: abia a doua încărcare e controlată de service worker. */
async function enableServiceWorker(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 });
  await waitLive(page);
}

const bannerOffline = (page: Page) => page.getByRole('status').filter({ hasText: 'Offline' });

test('pornește din cache offline: harta, programul și bannerul de vechime', async ({ page, context, request }) => {
  await resetBackend(request);
  await skipOnboarding(page);
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await enableServiceWorker(page);
  // Harta și programul se încarcă online, ca bucățile lor (lazy) să ajungă în cache.
  await goTo(page, 'Hartă');
  await expect(page.getByRole('button', { name: /^Techno Tent/ })).toBeVisible();
  await goTo(page, 'Program');
  await expect(page.locator('.ps-slot', { hasText: 'Aether & The Pulse' })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(bannerOffline(page)).toBeVisible({ timeout: 15_000 });
  await expect(bannerOffline(page)).toContainText('ultima stare acum');

  await goTo(page, 'Hartă');
  await expect(page.getByRole('button', { name: /^Techno Tent/ })).toBeVisible();
  await goTo(page, 'Program');
  await expect(page.locator('.ps-slot', { hasText: 'Aether & The Pulse' })).toBeVisible();

  await context.setOffline(false);
  await expect(bannerOffline(page)).toHaveCount(0, { timeout: 20_000 });
  expect(pageErrors).toEqual([]);
});

test('niciun răspuns privat nu ajunge în Cache Storage', async ({ page, request }) => {
  await resetBackend(request);
  await skipOnboarding(page);
  await enableServiceWorker(page);

  // Trafic privat prin service worker: trebuie să treacă direct prin rețea.
  await page.evaluate(async () => {
    const json = { 'Content-Type': 'application/json' };
    await fetch('/api/help', { method: 'POST', headers: json, body: JSON.stringify({ zone_id: 'main_stage', kind: 'medical' }) }).catch(() => undefined);
    await fetch('/api/chat', { method: 'POST', headers: json, body: JSON.stringify({ message: 'Unde e punctul medical?', user_location: 'main_stage' }) }).catch(() => undefined);
    await fetch('/api/plans', { method: 'POST', headers: json, body: JSON.stringify({ client_id: 'e2e-client-0001', slot_ids: [], zone_id: 'main_stage' }) }).catch(() => undefined);
    await fetch('/api/help').catch(() => undefined);
    await fetch('/api/chat').catch(() => undefined);
    await fetch('/api/admin/state').catch(() => undefined);
  });

  const cached = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) paths.push(new URL(req.url).pathname);
    }
    return paths;
  });
  // Dovada că cache-ul funcționează (datele publice se țin), și că nimic privat nu se ține.
  expect(cached).toContain('/api/state');
  expect(cached.filter((p) => /^\/api\/(admin|staff|help|plans|chat|stream)/.test(p))).toEqual([]);
});

test('ajutorul cerut fără semnal primește instrucțiuni și pleacă la reconectare', async ({ page, context, request }) => {
  await resetBackend(request);
  await skipOnboarding(page);
  await enableServiceWorker(page);

  await context.setOffline(true);
  await expect(bannerOffline(page)).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Ajutor discret' }).click();
  await page.getByRole('button', { name: /Am nevoie de medic/ }).click();
  await page.getByRole('button', { name: 'Trimite cererea' }).click();
  await expect(page.getByText('Mergi acum la cel mai apropiat membru staff sau sună la 112.')).toBeVisible();

  const sent = page.waitForRequest((r) => r.url().endsWith('/api/help') && r.method() === 'POST' && !!r.headers()['x-client-request-id']);
  await context.setOffline(false);
  const req = await sent;
  expect(req.headers()['x-client-request-id']).toMatch(/[\w-]{8,}/);
  await expect(page.getByText('Cererea ta de ajutor a ajuns')).toBeVisible({ timeout: 15_000 });
});
