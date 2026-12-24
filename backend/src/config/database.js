import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.databaseUrl,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (error) => {
  console.error('Gabim në lidhjen me PostgreSQL:', error.message);
});

export async function checkDatabaseConnection() {
  const result = await pool.query(
    'SELECT current_database() AS database, current_user AS user',
  );

  return result.rows[0];
}