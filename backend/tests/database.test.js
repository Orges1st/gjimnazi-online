import { test } from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';

// Test me databazën reale. Anashkalohet kur mungon DATABASE_URL.
const skip = env.databaseUrl ? false : 'DATABASE_URL mungon';

test('lidhja reale me PostgreSQL', { skip }, async () => {
  const { checkDatabaseConnection, pool } = await import('../src/config/database.js');

  try {
    const result = await checkDatabaseConnection();

    assert.ok(result.database);
    assert.ok(result.user);
  } finally {
    await pool.end();
  }
});