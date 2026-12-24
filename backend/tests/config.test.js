import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from '../src/config/env.js';
import { loadEnvFileIfPresent } from '../src/config/load-env-file.js';
import { describeError } from '../src/utils/describe-error.js';

test('mungesa e skedarit .env nuk shkakton gabim', () => {
  const missing = new URL('./nuk-ekziston.env', import.meta.url);

  assert.equal(loadEnvFileIfPresent(missing), false);
});

test('HOST bosh ose që mungon bëhet 127.0.0.1', () => {
  assert.equal(parseEnv({}).host, '127.0.0.1');
  assert.equal(parseEnv({ HOST: '' }).host, '127.0.0.1');
  assert.equal(parseEnv({ HOST: '   ' }).host, '127.0.0.1');
});

test('PORT i pavlefshëm refuzohet', () => {
  assert.throws(() => parseEnv({ PORT: 'abc' }), /PORT/);
  assert.throws(() => parseEnv({ PORT: '' }), /PORT/);
});

test('mesazhi nuk mbetet bosh për AggregateError', () => {
  const error = new AggregateError(
    [new Error('refuzuar te ::1'), new Error('refuzuar te 127.0.0.1')],
    '',
  );

  assert.equal(describeError(error), 'refuzuar te ::1; refuzuar te 127.0.0.1');
});