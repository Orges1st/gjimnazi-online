import pg from 'pg';
import { env } from './env.js';
import { describeError } from '../utils/describe-error.js';

if (!env.databaseUrl) {
  throw new Error('Mungon DATABASE_URL. Shikoni backend/.env.example.');
}

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.databaseUrl,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (error) => {
  console.error('Gabim në lidhjen me PostgreSQL:', describeError(error));
});

export async function checkDatabaseConnection() {
  const result = await pool.query(
    'SELECT current_database() AS database, current_user AS user',
  );

  return result.rows[0];
}