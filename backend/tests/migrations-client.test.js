// Përdor "pg" të vërtetë kundrejt një serveri TË RREMË në një portë të rastit.
// Nuk lidhet me PostgreSQL dhe nuk përdor portën 5432.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import pg from 'pg';
import { migrationClientConfig } from '../src/migrations/client-config.js';

const authenticationOk = Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 0]);
const readyForQuery = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]);

// Parametrat e nisjes vijnë si çifte "emër\0vlerë\0" pas 8 bajtesh.
function startupParameters(packet) {
  const parts = packet.subarray(8).toString('utf8').split('\0');
  const parameters = {};

  for (let i = 0; parts[i]; i += 2) {
    parameters[parts[i]] = parts[i + 1];
  }

  return parameters;
}

test('çdo lidhje e runner-it i dërgon timeout-et te serveri', async (t) => {
  let received;
  const server = createServer((socket) => {
    socket.on('error', () => {});
    socket.once('data', (packet) => {
      received = startupParameters(packet);
      socket.write(Buffer.concat([authenticationOk, readyForQuery]));
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());

  const { port } = server.address();
  const client = new pg.Client({
    ...migrationClientConfig(`postgres://perdorues:x@127.0.0.1:${port}/prove`),
    ssl: false,
  });
  await client.connect();
  await client.end();

  assert.equal(received.lock_timeout, '5000');
  assert.equal(received.statement_timeout, '60000');
  assert.equal(received.idle_in_transaction_session_timeout, '10000');
  assert.equal(received.idle_session_timeout, undefined);
  assert.equal(received.application_name, 'gjimnazi-migrate');
});

test('konfigurimi ka afat lidhjeje dhe nuk ndryshon adresën', () => {
  const config = migrationClientConfig('postgres://u:p@localhost:5432/db');

  assert.equal(config.connectionString, 'postgres://u:p@localhost:5432/db');
  assert.equal(config.connectionTimeoutMillis, 5000);
});
