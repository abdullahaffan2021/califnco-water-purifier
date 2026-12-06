import { test, expect } from '@playwright/test';

test.describe('Califnco Admin Dashboard E2E', () => {
  test('unauthenticated visitor is redirected to /login, sees DEMO ACCESS, and favicon loads', async ({ page, request }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Califnco Admin/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign In to Dashboard/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'DEMO ACCESS' })).toBeVisible();
    await expect(page.getByText('Please enter these credentials to log in and explore the Califnco Admin Dashboard.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy Email/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy Password/i })).toBeVisible();
    await expect(page.getByText(/Register|Sign Up/i)).toHaveCount(0);
    expect(consoleErrors.filter((e) => e.includes('invalid-api-key'))).toHaveLength(0);

    const favRes = await request.get('/favicon.svg');
    expect(favRes.status()).toBe(200);
  });

  test('validates empty login submission', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();
    await expect(page.getByText(/Enter a valid email address/i)).toBeVisible();
  });

  test('Firebase SDK is configured and does not show missing-configuration error on submit', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder('admin@califnco.com').fill('nonexistent-check@califnco.com');
    await page.getByPlaceholder('••••••••').fill('TestPass123');
    await page.getByRole('button', { name: /Sign In to Dashboard/i }).click();

    await page.waitForTimeout(2500);
    await expect(
      page.getByText(/Firebase Web SDK environment variables are not configured/i)
    ).toHaveCount(0);
  });
});
