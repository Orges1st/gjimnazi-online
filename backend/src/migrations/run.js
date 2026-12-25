// Ekzekuton migrimet. Lidhja jepet nga jashtë (connect), që logjika të testohet
// pa databazë. connect() kthen një objekt me query(text, values) dhe end().
import { lockKey, migrationLockKey, watchLock } from './lock.js';
import { planMigrations } from './plan.js';

// SPI e refuzon çdo komandë transaksioni brenda EXECUTE, dhe transaksioni i
// jashtëm i pengon COMMIT/ROLLBACK brenda DO dhe procedurave.
// Teksti i migrimit nuk futet kurrë në këtë string: ai lexohet nga cilësimi.
export const executeMigrationSql =
  "DO $$ BEGIN EXECUTE current_setting('gjimnazi.migration_sql'); END $$";

// Atributet që nuk lejohen as te migratori, as te roli runtime.
const elevatedAttributes = (alias) =>
  ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'rolreplication', 'rolbypassrls']
    .map((column) => `${alias}.${column}`)
    .join(' OR ');

// rolcanlogin nuk kontrollohet: modeli i LOGIN/NOLOGIN vendoset në fazat B4-B7.
const identitySql = `
  SELECT current_database() AS database,
         current_user AS "user",
         session_user AS session_user,
         (${elevatedAttributes('r')}) AS elevated,
         EXISTS (SELECT 1 FROM pg_auth_members m
                  WHERE m.member = r.oid OR m.roleid = r.oid) AS has_memberships,
         (SELECT pg_get_userbyid(d.datdba) FROM pg_database d
           WHERE d.datname = current_database()) AS owner,
         rt.oid IS NOT NULL AS runtime_role_exists,
         coalesce(${elevatedAttributes('rt')}, false) AS runtime_elevated,
         EXISTS (SELECT 1 FROM pg_auth_members m
                  WHERE m.member = rt.oid) AS runtime_has_memberships
    FROM pg_roles r
    LEFT JOIN pg_roles rt ON rt.rolname = $1::text
   WHERE r.rolname = current_user`;

function trackingTable(schema) {
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new Error('Emër i pavlefshëm skeme.');
  }

  return `${schema}.schema_migrations`;
}

async function close(client) {
  // Gabimi i mbylljes nuk duhet ta fshehë gabimin kryesor.
  try {
    await client.end();
  } catch {
    // Lidhja është tashmë e mbyllur.
  }
}

async function verifyIdentity(client, target) {
  const { rows } = await client.query(identitySql, [target.runtimeRole]);
  const identity = rows[0];

  if (
    identity?.database !== target.database ||
    identity.user !== target.user ||
    identity.session_user !== target.user ||
    identity.owner !== target.user
  ) {
    throw new Error(
      `Migrimi u ndal: duhet roli ${target.user} ` +
        `si pronar i databazës ${target.database}.`,
    );
  }

  // "!== false": një vlerë që mungon llogaritet si dështim.
  if (identity.elevated !== false) {
    throw new Error(`Migrimi u ndal: ${target.user} ka atribute administratori.`);
  }

  // Migratori nuk është anëtar i asnjë roli dhe askush nuk është anëtar i tij.
  if (identity.has_memberships !== false) {
    throw new Error(`Migrimi u ndal: ${target.user} ka anëtarësi rolesh.`);
  }

  if (identity.runtime_role_exists !== true) {
    throw new Error(`Migrimi u ndal: mungon roli ${target.runtimeRole}.`);
  }

  // Roli runtime mund të ketë anëtarë, por vetë nuk trashëgon nga askush.
  if (
    identity.runtime_elevated !== false ||
    identity.runtime_has_memberships !== false
  ) {
    throw new Error(
      `Migrimi u ndal: ${target.runtimeRole} ka atribute ose anëtarësi të papritura.`,
    );
  }
}

async function openVerified(connect, target) {
  const client = await connect();

  try {
    await verifyIdentity(client, target);
  } catch (error) {
    await close(client);
    throw error;
  }

  return client;
}

async function readApplied(client, table) {
  const found = await client.query(
    'SELECT to_regclass($1::text) IS NOT NULL AS found',
    [table],
  );

  if (!found.rows[0].found) {
    return [];
  }

  const { rows } = await client.query(
    `SELECT version, name, checksum FROM ${table} ORDER BY version`,
  );

  return rows;
}

async function createTrackingTable(client, table) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS ${table} (
      version    integer     PRIMARY KEY CHECK (version > 0),
      name       text        NOT NULL UNIQUE,
      checksum   char(64)    NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now(),
      applied_by text        NOT NULL DEFAULT current_user
    )`);
}

// Edhe nëse lidhja e bllokimit humbet, dy migrime nuk mund të ekzekutohen
// njëkohësisht, dhe një version i regjistruar nuk ekzekutohet përsëri.
async function claimMigration(client, migration, table) {
  const lock = await client.query(
    'SELECT pg_try_advisory_xact_lock($1::integer, $2::integer) AS locked',
    [...migrationLockKey],
  );

  if (lock.rows[0].locked !== true) {
    throw new Error('Një migrim tjetër është ende duke u ekzekutuar.');
  }

  const recorded = await client.query(
    `SELECT 1 FROM ${table} WHERE version = $1`,
    [migration.version],
  );

  if (recorded.rows.length > 0) {
    throw new Error('Ky version është regjistruar tashmë.');
  }
}

async function applyMigration(client, migration, runtimeRole, table, guard) {
  let committing = false;

  try {
    // Asnjë migrim nuk fillon pa bllokimin e vërtetuar.
    await guard.assertHeld();
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '10s'");
    await claimMigration(client, migration, table);
    await client.query("SELECT set_config('gjimnazi.runtime_role', $1, true)", [
      runtimeRole,
    ]);
    await client.query("SELECT set_config('gjimnazi.migration_sql', $1, true)", [
      migration.sql,
    ]);
    await client.query(executeMigrationSql);
    await client.query(
      `INSERT INTO ${table} (version, name, checksum) VALUES ($1, $2, $3)`,
      [migration.version, migration.name, migration.checksum],
    );

    // Kontrolli i fundit: pa bllokim, ndryshimet anulohen me ROLLBACK.
    await guard.assertHeld();
    committing = true;
    const result = await client.query('COMMIT');

    // PostgreSQL përgjigjet "ROLLBACK" nëse transaksioni kishte dështuar.
    if (result.command !== 'COMMIT') {
      throw new Error('Transaksioni nuk u ruajt.');
    }
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Mbyllja e lidhjes e anulon transaksionin në server.
    }

    const code = error.code ? ` [${error.code}]` : '';
    const warning = committing
      ? ' Rezultati i COMMIT mund të jetë i panjohur: ekzekutoni "status".'
      : '';

    throw new Error(
      `Migrimi ${migration.name} dështoi${code}: ${error.message}${warning}`,
      { cause: error },
    );
  }
}

// Vetëm lexon. Nuk krijon tabelën e migrimeve.
export async function getStatus({
  connect,
  target,
  migrations,
  trackingSchema = 'public',
}) {
  const table = trackingTable(trackingSchema);
  const client = await openVerified(connect, target);

  try {
    return planMigrations(migrations, await readApplied(client, table));
  } finally {
    await close(client);
  }
}

export async function runUp({
  connect,
  target,
  migrations,
  trackingSchema = 'public',
  log = () => {},
  lockCheckTimeoutMs = 5000,
}) {
  const table = trackingTable(trackingSchema);
  // Kjo lidhje mban bllokimin deri në fund.
  const lockClient = await openVerified(connect, target);

  try {
    const guard = watchLock(lockClient, { timeoutMs: lockCheckTimeoutMs });
    const lock = await lockClient.query(
      'SELECT pg_try_advisory_lock($1::integer, $2::integer) AS locked',
      [...lockKey],
    );

    if (lock.rows[0].locked !== true) {
      throw new Error('Një migrim tjetër është duke u ekzekutuar.');
    }

    await createTrackingTable(lockClient, table);
    const { pending } = planMigrations(
      migrations,
      await readApplied(lockClient, table),
    );
    const done = [];

    for (const migration of pending) {
      // Lidhje e re: cilësimet e një migrimi nuk kalojnë te tjetri.
      const client = await openVerified(connect, target);

      try {
        await applyMigration(
          client,
          migration,
          target.runtimeRole,
          table,
          guard,
        );
      } finally {
        await close(client);
      }

      done.push(migration.name);
      log(`U aplikua: ${migration.name}`);
    }

    if (guard.lost) {
      log('KUJDES: lidhja e bllokimit u ndërpre. Ekzekutoni "status".');
    }

    return done;
  } finally {
    await close(lockClient);
  }
}
