import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let databaseIsUp = true;

// Databazë e imituar: këto teste nuk kanë nevojë për PostgreSQL.
async function fakeCheckDatabase() {
  if (!databaseIsUp) {
    throw new Error('detaj i brendshëm');
  }
}

before(async () => {
  // Porta 0: sistemi zgjedh vetë një portë të lirë për testin.
  server = createApp({ checkDatabase: fakeCheckDatabase }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
});

test('GET /api/health kthen ok kur databaza punon', async () => {
  databaseIsUp = true;
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', database: 'ok' });
});

test('GET /api/health kthen 503 pa detaje kur databaza nuk punon', async () => {
  databaseIsUp = false;
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: 'error',
    database: 'unavailable',
  });
});

test('një adresë API që nuk ekziston kthen 404', async () => {
  const response = await fetch(`${baseUrl}/api/nuk-ekziston`);

  assert.equal(response.status, 404);
});

test('faqja kryesore shfaqet me header sigurie', async () => {
  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 200);
  assert.match(await response.text(), /Gjimnazi Online/);
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
});