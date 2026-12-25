// Teston rendin e komandave me lidhje të rreme. NUK provon sjelljen e PostgreSQL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  executeMigrationSql,
  getStatus,
  runUp,
} from '../src/migrations/run.js';
import { getTarget } from '../src/migrations/target.js';

const target = getTarget('dev');
const goodIdentity = {
  database: target.database,
  user: target.user,
  session_user: target.user,
  elevated: false,
  has_memberships: false,
  owner: target.user,
  runtime_role_exists: true,
  runtime_elevated: false,
  runtime_has_memberships: false,
};
const migrations = [1, 2].map((version) => ({
  version,
  name: `000${version}_m.sql`,
  sql: `SELECT ${version}; SELECT $$x$$;`,
  checksum: String(version).repeat(64),
}));

function fakeDatabase({
  identity = goodIdentity,
  locked = true,
  table = false,
  applied = [],
  failOn,
  commit = 'COMMIT',
  held = () => true,
  xactLocked = true,
  recorded = false,
  onQuery,
} = {}) {
  const clients = [];

  const connect = async () => {
    const client = Object.assign(new EventEmitter(), {
      queries: [],
      ended: false,
      async query(text, values) {
        client.queries.push({ text, values });
        // clients[0] është gjithmonë lidhja e bllokimit te runUp.
        onQuery?.(text, clients[0], client);

        if (failOn?.(text, values, clients.indexOf(client))) {
          throw Object.assign(new Error('gabim i simuluar'), { code: '42601' });
        }

        if (text.includes('current_database() AS database')) {
          return { rows: [identity] };
        }
        if (text.includes('pg_locks')) {
          return await Promise.resolve(held(client)).then((value) => ({
            rows: [{ held: value }],
          }));
        }
        if (text.includes('pg_try_advisory_xact_lock')) {
          return { rows: [{ locked: xactLocked }] };
        }
        if (text.startsWith('SELECT 1 FROM')) {
          return { rows: recorded ? [{}] : [] };
        }
        if (text.includes('pg_try_advisory_lock')) {
          return { rows: [{ locked }] };
        }
        if (text.includes('to_regclass')) {
          return { rows: [{ found: table }] };
        }
        if (text.startsWith('SELECT version')) {
          return { rows: applied };
        }

        return { rows: [], command: text === 'COMMIT' ? commit : undefined };
      },
      async end() {
        client.ended = true;
        client.emit('end');
      },
    });
    clients.push(client);
    return client;
  };

  const texts = () => clients.flatMap((c) => c.queries.map((q) => q.text));
  const allEnded = () => clients.every((c) => c.ended);

  return { connect, clients, texts, allEnded };
}

test('status nuk ndryshon asgjë', async () => {
  const db = fakeDatabase();

  const result = await getStatus({ connect: db.connect, target, migrations });

  assert.equal(result.pending.length, 2);
  assert.ok(db.texts().every((text) => text.trim().startsWith('SELECT')));
  assert.ok(db.allEnded());
});

test('çdo migrim ka lidhjen e vet dhe rendin e saktë', async () => {
  const db = fakeDatabase();

  const done = await runUp({ connect: db.connect, target, migrations });

  assert.deepEqual(done, ['0001_m.sql', '0002_m.sql']);
  assert.equal(db.clients.length, 3);
  assert.ok(db.allEnded());

  const [, first] = db.clients;
  const steps = first.queries.slice(1);
  assert.deepEqual(
    steps.map((q) => q.text.split(' ')[0]),
    [
      'BEGIN', 'SET', 'SET', 'SET',
      'SELECT', 'SELECT', // bllokimi i transaksionit dhe kontrolli i versionit
      'SELECT', 'SELECT', // roli runtime dhe teksti i migrimit
      'DO', 'INSERT', 'COMMIT',
    ],
  );
  assert.deepEqual(steps[6].values, [target.runtimeRole]);
  assert.deepEqual(steps[7].values, [migrations[0].sql]);
  assert.equal(steps[8].text, executeMigrationSql);
  // Bllokimi kontrollohet para BEGIN dhe para COMMIT, për çdo migrim.
  const checks = db.clients[0].queries.filter((q) => q.text.includes('pg_locks'));
  assert.equal(checks.length, 4);
  // Teksti i migrimit dërgohet vetëm si parametër.
  assert.ok(db.texts().every((text) => !text.includes(migrations[0].sql)));
});

test('gabimi bën ROLLBACK dhe ndal migrimet pasuese', async () => {
  const db = fakeDatabase({ failOn: (text) => text === executeMigrationSql });

  await assert.rejects(
    runUp({ connect: db.connect, target, migrations }),
    /0001_m\.sql dështoi \[42601\]/,
  );

  const texts = db.texts();
  assert.ok(texts.includes('ROLLBACK'));
  assert.ok(!texts.includes('COMMIT'));
  assert.ok(!texts.some((text) => text.startsWith('INSERT')));
  assert.equal(db.clients.length, 2);
  assert.ok(db.allEnded());
});

test('dështimi i regjistrimit nuk bën COMMIT', async () => {
  const db = fakeDatabase({ failOn: (text) => text.startsWith('INSERT') });

  await assert.rejects(runUp({ connect: db.connect, target, migrations }));

  assert.ok(db.texts().includes('ROLLBACK'));
  assert.ok(!db.texts().includes('COMMIT'));
});

test('COMMIT që kthen ROLLBACK njoftohet si dështim', async () => {
  const db = fakeDatabase({ commit: 'ROLLBACK' });

  await assert.rejects(
    runUp({ connect: db.connect, target, migrations }),
    /COMMIT mund të jetë i panjohur/,
  );
});

test('pa bllokimin nuk ekzekutohet asgjë', async () => {
  const db = fakeDatabase({ locked: false });

  await assert.rejects(
    runUp({ connect: db.connect, target, migrations }),
    /Një migrim tjetër/,
  );

  assert.ok(!db.texts().some((text) => /CREATE|BEGIN/.test(text)));
  assert.ok(db.allEnded());
});

test('identiteti i gabuar ndalet para çdo ndryshimi', async () => {
  const wrong = [
    { database: 'postgres' },
    { user: 'postgres' },
    { session_user: 'postgres' },
    { elevated: true },
    { elevated: undefined },
    { has_memberships: true },
    { has_memberships: undefined },
    { owner: 'gjimnazi_app' },
    { runtime_role_exists: false },
    { runtime_elevated: true },
    { runtime_elevated: undefined },
    { runtime_has_memberships: true },
    { runtime_has_memberships: undefined },
  ];

  for (const change of wrong) {
    const db = fakeDatabase({ identity: { ...goodIdentity, ...change } });

    await assert.rejects(
      runUp({ connect: db.connect, target, migrations }),
      /u ndal/,
    );
    assert.equal(db.texts().length, 1);
    assert.ok(db.allEnded());
  }
});

test('migrimi i ndryshuar nuk lejon asnjë migrim të ri', async () => {
  const db = fakeDatabase({
    table: true,
    applied: [{ ...migrations[0], checksum: 'f'.repeat(64) }],
  });

  await assert.rejects(
    runUp({ connect: db.connect, target, migrations }),
    /ka ndryshuar/,
  );

  assert.ok(!db.texts().includes('BEGIN'));
});

test('emri i skemës së pasigurt refuzohet para lidhjes', async () => {
  const db = fakeDatabase();

  await assert.rejects(
    runUp({
      connect: db.connect,
      target,
      migrations,
      trackingSchema: 'public; DROP',
    }),
    /skeme/,
  );

  assert.equal(db.clients.length, 0);
});

const drop = (lockClient) =>
  lockClient.emit('error', new Error('Connection terminated unexpectedly'));

const count = (db, start) =>
  db.texts().filter((text) => text.startsWith(start)).length;

function up(db, options = {}) {
  return runUp({ connect: db.connect, target, migrations, ...options });
}

test('humbja para migrimit të parë: asnjë BEGIN', async () => {
  const db = fakeDatabase({
    onQuery: (text, lockClient) => {
      if (text.includes('CREATE TABLE')) drop(lockClient);
    },
  });

  await assert.rejects(up(db), /Humbi bllokimi/);

  assert.equal(count(db, 'BEGIN'), 0);
  assert.ok(db.allEnded());
});

test('humbja gjatë një migrimi: ROLLBACK dhe asnjë COMMIT', async () => {
  const db = fakeDatabase({
    onQuery: (text, lockClient) => {
      if (text === executeMigrationSql) drop(lockClient);
    },
  });

  await assert.rejects(up(db), /0001_m\.sql dështoi.*Humbi bllokimi/);

  assert.equal(count(db, 'ROLLBACK'), 1);
  assert.equal(count(db, 'COMMIT'), 0);
  assert.equal(db.clients.length, 2);
  assert.ok(db.allEnded());
});

test('humbja gjatë COMMIT: migrimi tjetër nuk fillon', async () => {
  const applied = [];
  const db = fakeDatabase({
    onQuery: (text, lockClient) => {
      if (text === 'COMMIT') drop(lockClient);
    },
  });

  await assert.rejects(
    up(db, { log: (line) => applied.push(line) }),
    /0002_m\.sql dështoi.*Humbi bllokimi/,
  );

  assert.deepEqual(applied, ['U aplikua: 0001_m.sql']);
  assert.equal(count(db, 'BEGIN'), 1);
  assert.equal(count(db, 'DO'), 1);
});

test('edhe ngjarja "end" e lidhjes e ndal ekzekutimin', async () => {
  const db = fakeDatabase({
    onQuery: (text, lockClient) => {
      if (text === executeMigrationSql) lockClient.emit('end');
    },
  });

  await assert.rejects(up(db), /lidhja u mbyll/);

  assert.equal(count(db, 'COMMIT'), 0);
});

test('pa ngjarje: kontrolli në server e zbulon humbjen', async () => {
  const failures = [
    () => false,
    () => {
      throw new Error('socket i mbyllur');
    },
    () => new Promise(() => {}),
  ];

  for (const failure of failures) {
    let checks = 0;
    // Kontrolli i parë kalon; ai para COMMIT dështon.
    const db = fakeDatabase({
      held: () => (++checks === 1 ? true : failure()),
    });

    await assert.rejects(
      up(db, { lockCheckTimeoutMs: 20 }),
      /Humbi bllokimi/,
    );

    assert.equal(count(db, 'DO'), 1);
    assert.equal(count(db, 'COMMIT'), 0);
    assert.equal(count(db, 'ROLLBACK'), 1);
  }
});

test('humbja gjatë COMMIT të fundit njoftohet me paralajmërim', async () => {
  const lines = [];
  let commits = 0;
  const db = fakeDatabase({
    onQuery: (text, lockClient) => {
      if (text === 'COMMIT' && ++commits === 2) drop(lockClient);
    },
  });

  const done = await up(db, { log: (line) => lines.push(line) });

  assert.equal(done.length, 2);
  assert.match(lines.at(-1), /KUJDES/);
});

test('pa bllokimin e transaksionit ose me version të regjistruar, SQL nuk ekzekutohet', async () => {
  const cases = [
    [{ xactLocked: false }, /ende duke u ekzekutuar/],
    [{ recorded: true }, /regjistruar tashmë/],
  ];

  for (const [options, message] of cases) {
    const db = fakeDatabase(options);

    await assert.rejects(up(db), message);

    assert.equal(count(db, 'DO'), 0);
    assert.equal(count(db, 'COMMIT'), 0);
    assert.equal(count(db, 'ROLLBACK'), 1);
  }
});

test('kontrolli i identitetit përfshin atributet dhe anëtarësitë, jo LOGIN', async () => {
  const db = fakeDatabase();

  await getStatus({ connect: db.connect, target, migrations });

  const { text, values } = db.clients[0].queries[0];

  for (const column of [
    'rolsuper',
    'rolcreatedb',
    'rolcreaterole',
    'rolreplication',
    'rolbypassrls',
  ]) {
    assert.ok(text.includes(`r.${column}`), column);
    assert.ok(text.includes(`rt.${column}`), column);
  }

  assert.match(text, /m\.member = r\.oid OR m\.roleid = r\.oid/);
  assert.match(text, /m\.member = rt\.oid/);
  assert.doesNotMatch(text, /rolcanlogin/);
  assert.deepEqual(values, [target.runtimeRole]);
});

test('status gjithashtu refuzon një identitet të pasigurt', async () => {
  const db = fakeDatabase({
    identity: { ...goodIdentity, has_memberships: true },
  });

  await assert.rejects(
    getStatus({ connect: db.connect, target, migrations }),
    /anëtarësi/,
  );

  assert.equal(db.texts().length, 1);
  assert.ok(db.allEnded());
});
