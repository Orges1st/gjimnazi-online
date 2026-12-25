import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planMigrations } from '../src/migrations/plan.js';

const file = (version, sum = 'a') => ({
  version,
  name: `000${version}_m.sql`,
  checksum: sum,
});

test('vetëm migrimet e paaplikuara mbeten në pritje', () => {
  const result = planMigrations([file(1), file(2), file(3)], [file(1)]);

  assert.equal(result.appliedCount, 1);
  assert.deepEqual(result.pending.map((m) => m.version), [2, 3]);
});

test('migrimi i ndryshuar, i riemërtuar ose i fshirë e ndal planin', () => {
  assert.throws(() => planMigrations([file(1, 'b')], [file(1)]), /ka ndryshuar/);
  assert.throws(
    () => planMigrations([{ ...file(1), name: '0001_x.sql' }], [file(1)]),
    /riemërtua/,
  );
  assert.throws(() => planMigrations([], [file(1)]), /Mungon skedari/);
});

test('numri më i vogël se i fundit i aplikuar refuzohet', () => {
  assert.throws(
    () => planMigrations([file(1), file(2)], [file(2)]),
    /jashtë radhe/,
  );
});
