import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createPool, poolDefaults } from '../src/config/create-pool.js';
import { loadEnvFileIfPresent } from '../src/config/load-env-file.js';
import {
  assertTestTarget,
  isHbaRejection,
  readTestDatabaseUrl,
} from './helpers/database-guard.js';

// Lexohet vetëm .env.test dhe vetëm TEST_DATABASE_URL, kurrë DATABASE_URL.
loadEnvFileIfPresent(new URL('../.env.test', import.meta.url));
const url = readTestDatabaseUrl(process.env);
const skip = url ? false : 'TEST_DATABASE_URL mungon';

// npm run test:db nuk lejohet të kalojë duke anashkaluar testet.
if (!url && process.env.npm_lifecycle_event === 'test:db') {
  throw new Error('test:db kërkon TEST_DATABASE_URL te backend/.env.test.');
}

// Lidhje me të njëjtat kredenciale, por me adresë dhe databazë të zgjedhur.
function poolFor(host, database) {
  const { port, username, password } = new URL(url);

  return new pg.Pool({
    ...poolDefaults,
    host,
    database,
    port: Number(port || 5432),
    user: decodeURIComponent(username),
    password: decodeURIComponent(password),
  });
}

const identity = 'SELECT current_database() AS database, current_user AS user';

describe('databaza test', { skip }, () => {
  let pool;

  // Asnjë test nuk nis pa e konfirmuar serveri databazën dhe rolin.
  before(async () => {
    pool = createPool(url);

    const { rows } = await pool.query(identity);

    assertTestTarget(rows[0]);
  });

  after(async () => {
    await pool.end();
  });

  // Izolimi varet nga pg_hba.conf, prandaj provohen IPv4 dhe IPv6 veç e veç.
  for (const host of ['127.0.0.1', '::1']) {
    test(`lejohet te databaza test nga ${host}`, async () => {
      const allowed = poolFor(host, 'gjimnazi_online_test');

      try {
        const { rows } = await allowed.query(identity);

        assertTestTarget(rows[0]);
      } finally {
        await allowed.end();
      }
    });

    for (const database of ['gjimnazi_online', 'postgres']) {
      test(`refuzohet te ${database} nga ${host}`, async () => {
        const forbidden = poolFor(host, database);

        try {
          // Dështon nëse lidhja pranohet. Nuk dërgohet asnjë query.
          await assert.rejects(
            async () => {
              const client = await forbidden.connect();
              client.release();
            },
            (error) => {
              assert.ok(
                isHbaRejection(error),
                `Pritej refuzim nga pg_hba.conf, erdhi ${error.code}: ${error.message}`,
              );
              return true;
            },
          );
        } finally {
          await forbidden.end();
        }
      });
    }
  }

  test('roli i testeve nuk ka atribute administratori as anëtarësi', async () => {
    const { rows } = await pool.query(
      `SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
              (SELECT count(*)::int FROM pg_auth_members
                WHERE member = r.oid OR roleid = r.oid) AS memberships
         FROM pg_roles r WHERE rolname = current_user`,
    );

    assert.deepEqual(rows[0], {
      rolsuper: false,
      rolcreatedb: false,
      rolcreaterole: false,
      rolreplication: false,
      rolbypassrls: false,
      memberships: 0,
    });
  });

  test('roli i testeve ka vetëm CONNECT te databaza test', async () => {
    const { rows } = await pool.query(
      `SELECT has_database_privilege(current_database(), 'CONNECT') AS db_connect,
              has_database_privilege(current_database(), 'CREATE') AS db_create,
              has_database_privilege(current_database(), 'TEMP') AS db_temp,
              has_schema_privilege('public', 'USAGE') AS schema_usage,
              has_schema_privilege('public', 'CREATE') AS schema_create`,
    );

    assert.deepEqual(rows[0], {
      db_connect: true,
      db_create: false,
      db_temp: false,
      schema_usage: false,
      schema_create: false,
    });
  });

  test('databaza test ka pronarin dhe lejet e pritura', async () => {
    const { rows } = await pool.query(
      `SELECT d.datdba::regrole::text AS owner,
              array(SELECT a.privilege_type FROM aclexplode(d.datacl) a
                     WHERE a.grantee = current_user::regrole) AS direct,
              array(SELECT a.privilege_type FROM aclexplode(d.datacl) a
                     WHERE a.grantee = 0) AS via_public,
              (SELECT count(*)::int FROM pg_namespace n, aclexplode(n.nspacl) a
                WHERE n.nspname = 'public'
                  AND a.grantee IN (0, current_user::regrole)) AS schema_grants
         FROM pg_database d WHERE d.datname = current_database()`,
    );

    assert.deepEqual(rows[0], {
      owner: 'gjimnazi_migrator',
      direct: ['CONNECT'],
      via_public: [],
      schema_grants: 0,
    });
  });

  test('roli i testeve nuk ka leje të drejtpërdrejtë te zhvillimi', async (t) => {
    const { rows } = await pool.query(
      `SELECT (SELECT count(*)::int FROM aclexplode(d.datacl) a
                WHERE a.grantee = current_user::regrole) AS direct,
              d.datdba = current_user::regrole AS owner,
              has_database_privilege(d.oid, 'CONNECT') AS effective_connect
         FROM pg_database d WHERE d.datname = 'gjimnazi_online'`,
    );

    assert.equal(rows[0].direct, 0);
    assert.equal(rows[0].owner, false);
    // Në fazën A vlen true (përmes PUBLIC): këto leje NUK e izolojnë rolin.
    t.diagnostic(`CONNECT efektiv te gjimnazi_online: ${rows[0].effective_connect}`);
  });

  test('statement_timeout: PostgreSQL e ndërpret query-n', async () => {
    const shortPool = createPool(url, { statement_timeout: 200 });

    try {
      await assert.rejects(shortPool.query('SELECT pg_sleep(2)'), { code: '57014' });
    } finally {
      await shortPool.end();
    }
  });

  test('query_timeout: Node ndalon së prituri', async () => {
    // statement_timeout më i gjatë; query-ja mund të vazhdojë ende në server.
    const shortPool = createPool(url, { statement_timeout: 3000, query_timeout: 200 });

    try {
      await assert.rejects(shortPool.query('SELECT pg_sleep(1)'), /Query read timeout/);
    } finally {
      await shortPool.end();
    }
  });
});