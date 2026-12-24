import pg from 'pg';

export const poolDefaults = Object.freeze({
  connectionTimeoutMillis: 5000,
  // Parametër i PostgreSQL: serveri e ndërpret vetë query-n që zgjat më shumë.
  statement_timeout: 5000,
  // Afat i node-postgres: Node ndalon së prituri. Nuk e anulon query-n në server.
  query_timeout: 6000,
  // PostgreSQL mbyll sesionet me transaksion të lënë hapur.
  idle_in_transaction_session_timeout: 10000,
});

export function createPool(connectionString, overrides = {}) {
  return new pg.Pool({ connectionString, ...poolDefaults, ...overrides });
}