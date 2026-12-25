import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { isHbaRejection, readTestDatabaseUrl } from './helpers/database-guard.js';

const read = (value) => readTestDatabaseUrl({ TEST_DATABASE_URL: value });
const base = 'postgres://gjimnazi_test:p@localhost/gjimnazi_online_test';

test('refuzon databazën e zhvillimit', () => {
  assert.throws(() => read('postgres://gjimnazi_test:p@localhost/gjimnazi_online'), /_test/);
});

test('refuzon një databazë tjetër që mbaron me _test', () => {
  assert.throws(() => read('postgres://gjimnazi_test:p@localhost/tjeter_test'), /databaza/);
});

test('refuzon rolin e aplikacionit', () => {
  assert.throws(
    () => read('postgres://gjimnazi_app:p@localhost/gjimnazi_online_test'),
    /gjimnazi_test/,
  );
});

test('refuzon serverin e largët dhe parametrat', () => {
  assert.throws(() => read(base.replace('localhost', 'db.example.com')), /lokale/);
  assert.throws(() => read(`${base}?host=db.example.com`), /lokale/);
});
test('pranon portën 5432 dhe e vendos kur mungon', () => {
  assert.equal(read(base).includes(':5432/'), true);
  assert.equal(read(base.replace('/gjimnazi_online_test', ':5432/gjimnazi_online_test')).includes(':5432/'), true);
});

test('refuzon portat e tjera', () => {
  assert.throws(() => read(base.replace('/gjimnazi_online_test', ':5433/gjimnazi_online_test')), /5432/);
});

test('nuk përdor DATABASE_URL si zëvendësim', () => {
  assert.equal(readTestDatabaseUrl({ DATABASE_URL: base }), null);
});

test('gabimi për URL të pavlefshme nuk e nxjerr fjalëkalimin', () => {
  assert.throws(
    () => read('postgres://gjimnazi_test:ab#SEKRET@localhost/gjimnazi_online_test'),
    (error) => !inspect(error).includes('SEKRET'),
  );
});

test('njeh refuzimin nga një rregull reject', () => {
  const error = {
    code: '28000',
    message: 'pg_hba.conf rejects connection for host "127.0.0.1", no encryption',
  };

  assert.equal(isHbaRejection(error), true);
});

test('nuk pranon gabime të tjera si provë të pg_hba.conf', () => {
  const others = [
    { code: '28000', message: 'role "gjimnazi_test" is not permitted to log in' },
    { code: '28000', message: 'no pg_hba.conf entry for host "127.0.0.1"' },
    { code: '28P01', message: 'password authentication failed' },
    { code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 127.0.0.1:5432' },
  ];

  for (const error of others) {
    assert.equal(isHbaRejection(error), false, error.message);
  }
});