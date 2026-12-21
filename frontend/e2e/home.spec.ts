
import { test, expect } from '@playwright/test';

test.describe('Главная страница DomRent', () => {
  test('открывается главная страница приложения', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/DomRent/i);
    await expect(page.locator('body')).toBeVisible();
  });

  test('главная страница не показывает ошибку сервера', async ({ page }) => {
    const response = await page.goto('/');

    expect(response).not.toBeNull();
    expect(response?.status()).toBeLessThan(500);
  });
});
