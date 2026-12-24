import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { startServer } from '../src/start-server.js';

const host = '127.0.0.1';
const databaseOk = async () => ({ database: 'test' });

test('dështon kur porta është e zënë', async () => {
  const first = await startServer({
    app: express(),
    checkDatabase: databaseOk,
    host,
    port: 0,
  });

  try {
    await assert.rejects(
      startServer({
        app: express(),
        checkDatabase: databaseOk,
        host,
        port: first.server.address().port,
      }),
      { code: 'EADDRINUSE' },
    );
  } finally {
        await new Promise((resolve, reject) => {
      first.server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('nuk e hap portën kur databaza nuk punon', async () => {
  let listenCalled = false;
  const app = {
    listen() {
      listenCalled = true;
    },
  };
  const checkDatabase = async () => {
    throw new Error('lidhja u refuzua');
  };

  await assert.rejects(
    startServer({ app, checkDatabase, host, port: 0 }),
    /Lidhja me databazën dështoi: lidhja u refuzua/,
  );
  assert.equal(listenCalled, false);
});