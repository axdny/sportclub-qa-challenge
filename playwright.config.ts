import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Sitios públicos/productivos: pocos workers para no generar carga.
  workers: isCI ? 2 : 3,
  retries: isCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'api',
      testDir: './api/tests',
      use: {
        baseURL: process.env.DUMMYJSON_URL ?? 'https://dummyjson.com',
        extraHTTPHeaders: { Accept: 'application/json' },
      },
    },
    {
      name: 'web-chromium',
      testDir: './web/e2e',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.SPORTCLUB_URL ?? 'https://www.sportclub.com.ar',
        locale: 'es-AR',
      },
    },
    {
      name: 'web-firefox',
      testDir: './web/e2e',
      use: {
        ...devices['Desktop Firefox'],
        baseURL: process.env.SPORTCLUB_URL ?? 'https://www.sportclub.com.ar',
        locale: 'es-AR',
      },
    },
    {
      name: 'web-mobile',
      testDir: './web/e2e',
      use: {
        ...devices['Pixel 7'],
        baseURL: process.env.SPORTCLUB_URL ?? 'https://www.sportclub.com.ar',
        locale: 'es-AR',
      },
    },
  ],
});
