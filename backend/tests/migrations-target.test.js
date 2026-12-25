import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getTarget, readTargetUrl } from '../src/migrations/target.js';

const dev = getTarget('dev');
const read = (value) => readTargetUrl(dev, { MIGRATION_DATABASE_URL: value });
const base = 'postgres://gjimnazi_migrator:sekret-testi@localhost:5432';

test('vetëm "dev" dhe "test" janë objektiva', () => {
  for (const name of [undefined, '', 'prod', 'toString']) {
    assert.throws(() => getTarget(name), /dev/);
  }
});

test('adresa e saktë pranohet', () => {
  const value = `${base}/gjimnazi_online`;

  assert.equal(read(value), value);
});

test('adresat e gabuara refuzohen pa e zbuluar fjalëkalimin', () => {
  const values = [
    undefined,
    'jo-adrese',
    `${base}/gjimnazi_online_test`,
    `${base}/gjimnazi_online?host=example.com`,
    `${base}/gjimnazi_online#x`,
    'postgres://postgres:sekret-testi@localhost/gjimnazi_online',
    'postgres://gjimnazi_migrator:sekret-testi@example.com/gjimnazi_online',
    'http://gjimnazi_migrator:sekret-testi@localhost/gjimnazi_online',
    'postgres://gjimnazi_migrator:sekret-testi%@localhost/%',
  ];

  for (const value of values) {
    assert.throws(
      () => read(value),
      (error) => !error.message.includes('sekret-testi'),
    );
  }
});

test('objektivi test kërkon rolin dhe variablën e vet', () => {
  const target = getTarget('test');
  const value =
    'postgres://gjimnazi_test_migrator:x@127.0.0.1:5432/gjimnazi_online_test';

  assert.equal(
    readTargetUrl(target, { TEST_MIGRATOR_DATABASE_URL: value }),
    value,
  );
  assert.throws(
    () => readTargetUrl(target, { MIGRATION_DATABASE_URL: value }),
    /Mungon/,
  );
});

test('porta 5432 pranohet dhe vendoset kur mungon', () => {
  const explicit = `${base}/gjimnazi_online`;
  const omitted = explicit.replace(':5432', '');

  assert.equal(read(explicit), explicit);
  assert.equal(read(omitted), explicit);
});

test('portat e tjera refuzohen pa e zbuluar fjalëkalimin', () => {
  for (const port of ['5433', '6432', '54320', '543', '1', '0']) {
    const value = `${base}/gjimnazi_online`.replace(':5432', `:${port}`);

    assert.throws(
      () => read(value),
      (error) =>
        /portën 5432/.test(error.message) &&
        !error.message.includes('sekret-testi'),
    );
  }
});
