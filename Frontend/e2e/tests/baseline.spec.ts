import { test, expect } from '@playwright/test';
import { API, dismissToasts, goTo, resetBackend, waitLive } from './helpers';

test.beforeEach(async ({ request }) => {
  await resetBackend(request);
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
  await dismissToasts(page);
  await goTo(page, 'Asistent');
  const before = await page.locator('.msg.ai').count();
  await page.getByRole('button', { name: 'Unde e punctul medical?' }).click();
  await expect(page.locator('.msg.user').last()).toHaveText(/Unde e punctul medical\?/);
  await expect(page.locator('.msg.ai')).toHaveCount(before + 1);
  const reply = page.locator('.msg.ai').last();
  await expect(reply.locator('p')).not.toBeEmpty();
  await expect(page.locator('.msg.typing')).toHaveCount(0);
});

test('căutarea pe hartă găsește un punct și îl deschide', async ({ page }) => {
  await page.goto('/');
  await dismissToasts(page);
  await goTo(page, 'Hartă');
  await page.getByRole('textbox', { name: 'Caută pe hartă' }).fill('Nibiru Arena');
  const result = page.locator('.results').getByRole('button', { name: /Nibiru Arena/ }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page.getByRole('button', { name: 'Sunt aici' })).toBeVisible();
});

test('programul avertizează la suprapuneri', async ({ page }) => {
  await page.goto('/');
  await waitLive(page);
  await dismissToasts(page);
  await goTo(page, 'Program');
  const slot = (artist: string) => page.locator('.slot', { hasText: artist });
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
