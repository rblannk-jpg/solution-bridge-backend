/**
 * Integration test runner. Single worker so the transaction-per-test model
 * (BEGIN/ROLLBACK on one shared DB connection) is never raced by a parallel
 * test file. `tests/env.ts` sets the test DB + pool size BEFORE data-source.ts
 * is imported (it reads env at module load).
 */
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/env.ts'],
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.jest.json' }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(htmlparser2|domhandler|domutils|domelementtype|dom-serializer|entities)/)',
  ],
};
