import { defineConfig } from 'vitest/config';

// Firestore security-rules tests. Run with: npm run test:rules (starts the Firestore emulator)
export default defineConfig({
  test: { include: ['tests/**/*.rules.ts'], testTimeout: 20000, hookTimeout: 30000, fileParallelism: false },
});
