/**
 * Test environment bootstrap — runs (via jest `setupFiles`) BEFORE any test
 * module imports `data-source.ts`, which reads these vars at module load.
 *
 * Points the suite at a dedicated `solutionbridge_test` database (created +
 * migrated on first connect) so it never touches dev/prod data, and pins the
 * pool to a single connection so the per-test BEGIN/ROLLBACK wraps every query.
 */
function set(key: string, value: string): void {
  if (!process.env[key]) process.env[key] = value;
}

process.env.NODE_ENV = 'test';
process.env.DB_DATABASE = process.env.DB_DATABASE_TEST || 'solutionbridge_test';
process.env.DB_POOL_MAX = '1';

set('DB_HOST', process.env.DB_HOST || 'localhost');
set('DB_PORT', process.env.DB_PORT || '5432');
set('DB_USERNAME', process.env.DB_USERNAME || 'postgres');
set('DB_PASSWORD', process.env.DB_PASSWORD || 'qwerty');
set('ADMIN_USERNAME', 'admin');
set('ADMIN_PASSWORD', 'admin123');
set('SESSION_SECRET', 'test-session-secret');
set('JWT_SECRET', 'test-jwt-secret-please-change');
