import { test, expect } from '@playwright/test';
import { API, goTo, resetBackend, skipOnboarding, waitLive } from './helpers';

test.beforeEach(async ({ request, page }) => {
  await resetBackend(request);
  await skipOnboarding(page);
});

test('se încarcă fără erori în consolă', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'PulseStage' })).toBeVisible();
  await waitLive(page);
  expect(problems).toEqual([]);
});

test('chatul răspunde prin fallback determinist, fără LLM', async ({ page, request }) => {
  const health = await (await request.get(`${API}/api/health`)).json();
  expect(health.llm_configured).toBe(false);

  await page.goto('/');
  await waitLive(page);
  await goTo(page, 'Chat');
  await expect(page.locator('.ps-bubble--ai').first()).toBeVisible();
  const before = await page.locator('.ps-bubble--ai').count();
  const reply = page.waitForResponse((r) => r.url().endsWith('/api/chat') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Unde e punctul medical?' }).click();
  await expect(page.locator('.ps-bubble--user').last()).toContainText('Unde e punctul medical?');
  expect((await reply).ok()).toBeTruthy();
  await expect(page.locator('.ps-typing')).toHaveCount(0);
  await expect(page.locator('.ps-bubble--ai')).toHaveCount(before + 1);
  await expect(page.locator('.ps-bubble--ai').last().locator('.ps-bubble__text')).not.toBeEmpty();
});

test('atingerea unei zone pe hartă deschide fișa ei', async ({ page }) => {
  await page.goto('/');
  await waitLive(page);
  await goTo(page, 'Hartă');
  await page.getByRole('button', { name: /^Techno Tent/ }).click();
  await expect(page.getByRole('button', { name: 'Sunt aici' })).toBeVisible();
});

test('programul avertizează la suprapuneri', async ({ page }) => {
  await page.goto('/');
  await waitLive(page);
  await goTo(page, 'Program');
  const slot = (artist: string) => page.locator('.ps-slot', { hasText: artist });
  await slot('Aether & The Pulse').getByRole('button', { name: 'Adaugă' }).click();
  await expect(page.getByText('Ai suprapuneri în program')).toHaveCount(0);
  await slot('Subzero Protocol').getByRole('button', { name: 'Adaugă' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Ai suprapuneri în program' });
  await expect(alert).toContainText('Aether & The Pulse');
  await expect(alert).toContainText('Subzero Protocol');
  // Scoaterea unuia rezolvă conflictul
  await slot('Subzero Protocol').getByRole('button', { name: 'Scoate' }).click();
  await expect(page.getByText('Ai suprapuneri în program')).toHaveCount(0);
});

test('scenariul admin „saturate-main” apare ca alertă la participant în ≤ 5 s', async ({ page, request }) => {
  await page.goto('/');
  await waitLive(page);
  const res = await request.post(`${API}/api/admin/scenarios/saturate-main`);
  expect(res.ok()).toBeTruthy();
  const alert = page.getByRole('alert').filter({ hasText: 'Capacitate Critică (95%) la Main Stage' });
  await expect(alert).toBeVisible({ timeout: 5_000 });
});
