import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // They use a real PostgreSQL and Redis: docker compose -f docker-compose.dev.yml up -d postgres redis
    testTimeout: 20_000,
    hookTimeout: 40_000,
  },
});
