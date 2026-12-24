import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { readTestDatabaseUrl } from './helpers/database-guard.js';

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

test('nuk përdor DATABASE_URL si zëvendësim', () => {
  assert.equal(readTestDatabaseUrl({ DATABASE_URL: base }), null);
});

test('gabimi për URL të pavlefshme nuk e nxjerr fjalëkalimin', () => {
  assert.throws(
    () => read('postgres://gjimnazi_test:ab#SEKRET@localhost/gjimnazi_online_test'),
    (error) => !inspect(error).includes('SEKRET'),
  );
});