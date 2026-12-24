import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  // Porta 0: sistemi zgjedh vetë një portë të lirë për testin.
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
});

test('GET /api/health kthen status ok', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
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