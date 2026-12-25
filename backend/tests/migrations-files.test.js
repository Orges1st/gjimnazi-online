import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  checksum,
  loadMigrations,
  normalizeSql,
} from '../src/migrations/files.js';

async function withDirectory(t, files) {
  const path = await mkdtemp(join(tmpdir(), 'migrime-'));
  t.after(() => rm(path, { recursive: true, force: true }));

  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(path, name), content);
  }

  return pathToFileURL(path + sep);
}

test('dosja reale e migrimeve lexohet pa gabim', async () => {
  assert.ok(Array.isArray(await loadMigrations()));
});

test('migrimet renditen dhe skedarët jo-SQL anashkalohen', async (t) => {
  const directory = await withDirectory(t, {
    '0002_b.sql': 'SELECT 2;',
    '0001_a.sql': 'SELECT 1;',
    'README.md': 'shënim',
  });

  const migrations = await loadMigrations(directory);

  assert.deepEqual(
    migrations.map((migration) => [migration.version, migration.name]),
    [[1, '0001_a.sql'], [2, '0002_b.sql']],
  );
});

test('BOM dhe CRLF nuk e ndryshojnë checksum-in', () => {
  const windows = normalizeSql('\uFEFFSELECT 1;\r\nSELECT 2;\r\n');

  assert.equal(windows, 'SELECT 1;\nSELECT 2;\n');
  assert.equal(checksum(windows), checksum('SELECT 1;\nSELECT 2;\n'));
  assert.match(checksum(windows), /^[0-9a-f]{64}$/);
});

test('emri i gabuar, numri 0000, përsëritja dhe skedari bosh refuzohen', async (t) => {
  const cases = [
    [{ '1_a.sql': 'SELECT 1;' }, /Emër i pavlefshëm/],
    [{ '0001-a.sql': 'SELECT 1;' }, /Emër i pavlefshëm/],
    [{ '0001_A.SQL': 'SELECT 1;' }, /Emër i pavlefshëm/],
    [{ '0000_a.sql': 'SELECT 1;' }, /Emër i pavlefshëm/],
    [{ '0001_a.sql': 'SELECT 1;', '0001_b.sql': 'SELECT 1;' }, /përsëritur/],
    [{ '0001_a.sql': ' \n' }, /bosh/],
  ];

  for (const [files, message] of cases) {
    const directory = await withDirectory(t, files);
    await assert.rejects(loadMigrations(directory), message);
  }
});
