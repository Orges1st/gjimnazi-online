import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvFileIfPresent } from '../src/config/load-env-file.js';
import { describeError } from '../src/utils/describe-error.js';

test('mungesa e skedarit .env nuk shkakton gabim', () => {
  const missing = new URL('./nuk-ekziston.env', import.meta.url);

  assert.equal(loadEnvFileIfPresent(missing), false);
});

test('mesazhi nuk mbetet bosh për AggregateError', () => {
  const error = new AggregateError(
    [new Error('refuzuar te ::1'), new Error('refuzuar te 127.0.0.1')],
    '',
  );

  assert.equal(describeError(error), 'refuzuar te ::1; refuzuar te 127.0.0.1');
});