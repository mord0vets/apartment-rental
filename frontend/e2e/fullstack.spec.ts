
import { test, expect } from '@playwright/test';

test.describe('Full Stack DomRent', () => {
  test('backend возвращает квартиры из PostgreSQL', async ({ request }) => {
    const response = await request.get(
      'http://127.0.0.1:3000/api/apartments'
    );

    expect(response.status()).toBe(200);

    const data = await response.json();

    expect(data.total).toBe(20);
    expect(data.items).toHaveLength(10);
    expect(data.items[0]).toHaveProperty('title');
    expect(data.items[0]).toHaveProperty('pricePerDay');
  });

  test('квартиры отображаются на главной странице', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByText('Большие апартаменты в Адлере')
    ).toBeVisible();
  });
});
