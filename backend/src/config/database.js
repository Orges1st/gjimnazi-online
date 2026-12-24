import { env } from './env.js';
import { createPool } from './create-pool.js';
import { describeError } from '../utils/describe-error.js';

if (!env.databaseUrl) {
  throw new Error('Mungon DATABASE_URL. Shikoni backend/.env.example.');
}

export const pool = createPool(env.databaseUrl);

pool.on('error', (error) => {
  console.error('Gabim në lidhjen me PostgreSQL:', describeError(error));
});

export async function checkDatabaseConnection() {
  const result = await pool.query(
    'SELECT current_database() AS database, current_user AS user',
  );

  return result.rows[0];
}