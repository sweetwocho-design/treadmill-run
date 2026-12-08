import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  use: {
    baseURL: 'https://localhost:5173',
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'phone-portrait',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'https://localhost:5173',
    ignoreHTTPSErrors: true,
    reuseExistingServer: true,
  },
});
