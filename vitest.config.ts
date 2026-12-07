import { defineConfig } from 'vitest/config';

// Mirror the tsconfig `~/*` → `src/*` alias for tests.
export default defineConfig({
  resolve: { alias: { '~': decodeURIComponent(new URL('./src', import.meta.url).pathname) } },
});
