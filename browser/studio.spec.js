import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function checkAccessibility(page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([]);
}

test('desktop routes across a floor, diagnoses a live elevator closure, and exports the plan', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const route = page.getByRole('region', { name: 'Route result' });
  await expect(route.getByRole('heading', { name: 'Step-free route', exact: true })).toBeVisible();
  await expect(route.getByText('54 m', { exact: true })).toBeVisible();
  await checkAccessibility(page);
  await page.screenshot({ path: info.outputPath('hallfolio-desktop.png'), fullPage: true });

  await route.getByRole('button', { name: 'Upper floor' }).click();
  await expect(page.getByRole('heading', { name: 'Upper floor', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: /Upper floor diagram/ })).toBeVisible();
  await page.getByRole('button', { name: 'Edit plan', exact: true }).click();
  await page.getByRole('button', { name: 'Edit West elevator', exact: true }).click();
  await page.getByLabel('Closure reason').fill('Scheduled inspection');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Plan route', exact: true }).click();
  await expect(route.getByRole('heading', { name: 'No step-free route' })).toBeVisible();
  await expect(route.getByText('Closed · Scheduled inspection', { exact: true })).toBeVisible();
  await expect(route.getByText('North stairs')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('hallfolio-closure.png'), fullPage: true });

  await page.getByLabel('Step-free only').uncheck();
  await expect(route.getByText('49 m', { exact: true })).toBeVisible();
  await expect(route.getByText('North stairs', { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('hallfolio-plan.json');
  const document = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(document.connections.find(edge => edge.id === 'west-lift').closure).toBe('Scheduled inspection');

  await page.reload();
  await expect(route.getByRole('heading', { name: 'No step-free route' })).toBeVisible();
  await route.getByRole('button', { name: 'Inspect West elevator' }).click();
  await page.getByLabel('Closure reason').clear();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Plan route', exact: true }).click();
  await expect(route.getByText('54 m', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('narrow layout imports a user plan, edits it, and checks width evidence', async ({ browser }, info) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    baseURL: 'http://127.0.0.1:8079' });
  const page = await context.newPage();
  try {
    await page.goto('/');
    const upload = page.locator('#file');
    await upload.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from([0xff, 0xfe]) });
    await expect(page.getByRole('status')).toHaveText('Use a UTF-8 JSON plan file.');
    await expect(page.getByRole('heading', { name: 'Alder Branch Library' })).toBeVisible();

    page.once('dialog', confirm => confirm.accept());
    await upload.setInputFiles('examples/community-center.json');
    await expect(page.getByRole('heading', { name: 'Birch Community Center' })).toBeVisible();
    const route = page.getByRole('region', { name: 'Route result' });
    await expect(route.locator('.distance')).toHaveText('22 m');
    await page.getByLabel('Minimum clear width (cm)').fill('91');
    await expect(route.getByText('90 cm clear width is below 91 cm')).toBeVisible();
    await expect(page.locator('[data-connection="terrace-ramp"]')).toHaveClass(/excluded/);
    await page.getByLabel('Minimum clear width (cm)').fill('90');
    await expect(route.locator('.distance')).toHaveText('22 m');
    await checkAccessibility(page);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(fits).toBe(true);
    await page.screenshot({ path: info.outputPath('hallfolio-mobile.png'), fullPage: true });

    const editor = page.getByRole('dialog');
    await page.getByRole('button', { name: 'Edit plan', exact: true }).click();
    await page.getByRole('button', { name: 'Add floor', exact: true }).click();
    await editor.getByLabel('Floor name').fill('Workshop level');
    await editor.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Workshop level' })).toBeVisible();
    await page.getByRole('button', { name: 'Add place', exact: true }).click();
    await editor.getByLabel('Place name').fill('Ceramics workshop');
    await editor.getByLabel('X coordinate').fill('100');
    await editor.getByLabel('Y coordinate').fill('24');
    await editor.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Edit Ceramics workshop' })).toBeVisible();

    await page.getByRole('button', { name: 'Add connection', exact: true }).click();
    await editor.getByLabel('Connection name').fill('Workshop ramp');
    await editor.getByLabel('Connection type').selectOption('ramp');
    await editor.getByLabel('Second place').selectOption('terrace');
    await editor.getByLabel('Step-free status').selectOption('yes');
    await editor.getByLabel('Distance (m)').fill('20');
    await editor.getByLabel('Clear width (cm)', { exact: true }).fill('95');
    await editor.getByLabel('Data source or survey note').fill('Fixture measurement');
    await editor.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Edit Workshop ramp' })).toBeVisible();

    await page.getByRole('button', { name: 'Add connection', exact: true }).click();
    await editor.getByLabel('Connection name').fill('Workshop elevator');
    await editor.getByLabel('Connection type').selectOption('elevator');
    await editor.getByLabel('Second place').selectOption('terrace');
    await editor.getByLabel('Step-free status').selectOption('yes');
    await editor.getByLabel('Distance (m)').fill('19');
    await editor.getByLabel('Clear width (cm)', { exact: true }).fill('95');
    await editor.getByLabel('Closure reason').fill('Service check');
    await editor.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Edit Workshop elevator' })).toBeVisible();
    const markers = page.locator('#diagram [data-connection]');
    await expect(markers).toHaveCount(2);
    const positions = await markers.evaluateAll(items => items.map(item => item.getAttribute('transform')));
    expect(new Set(positions).size).toBe(2);

    await page.getByRole('button', { name: 'Plan route', exact: true }).click();
    await page.getByLabel('To', { exact: true }).selectOption({ label: 'Ceramics workshop' });
    await expect(route.getByText('42 m', { exact: true })).toBeVisible();
    await expect(route.getByText('Workshop ramp', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit plan', exact: true }).click();
    page.once('dialog', confirm => confirm.accept());
    await page.getByRole('button', { name: 'New plan', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Untitled plan' })).toBeVisible();
    await expect(page.getByText('No places on this floor', { exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('server only exposes fixed loopback assets', async ({ request }) => {
  expect((await request.get('/')).headers()['content-security-policy']).toContain("default-src 'none'");
  expect((await request.get('/package.json')).status()).toBe(404);
  expect((await request.post('/')).status()).toBe(405);
  expect((await request.get('/', { headers: { Host: 'hallfolio.invalid:8079' } })).status()).toBe(421);
});

test('editing the fallback sample preserves unreadable storage until confirmed replacement', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('hallfolio-plan-v1', '{"version":'));
  await page.reload();
  await page.getByRole('button', { name: 'Edit plan', exact: true }).click();
  await page.getByRole('button', { name: 'Edit West elevator' }).click();
  await page.getByLabel('Closure reason').fill('Inspection');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const saved = () => page.evaluate(() => localStorage.getItem('hallfolio-plan-v1'));
  expect(await saved()).toBe('{"version":');
  await expect(page.getByRole('status')).toContainText('Export JSON');
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#new').click();
  expect(await saved()).toBe('{"version":');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#new').click();
  expect(JSON.parse(await saved()).title).toBe('Untitled plan');
});
