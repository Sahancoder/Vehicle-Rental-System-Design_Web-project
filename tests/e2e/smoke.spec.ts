import { test, expect } from '@playwright/test';

test.describe('DriveGo Localhost Smoke E2E', () => {
  test('landing page and vehicle catalogue load cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('DriveGo')).toBeVisible();
    await page.getByRole('link', { name: /Vehicles/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Vehicle Catalogue' })).toBeVisible();
  });
});
