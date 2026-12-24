import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShutdown } from '../src/shutdown.js';

const silentLog = { log() {}, error() {} };

test('mbyll serverin para databazës, vetëm një herë', async () => {
  const steps = [];
  const shutdown = createShutdown({
    server: {
      close(callback) {
        steps.push('server');
        callback();
      },
    },
    closeDatabase: async () => steps.push('database'),
    exit: (code) => steps.push(`exit ${code}`),
    log: silentLog,
  });

  await Promise.all([shutdown('SIGINT'), shutdown('SIGTERM')]);

  assert.deepEqual(steps, ['server', 'database', 'exit 0']);
});

test('kthen kodin 1 kur mbyllja e databazës dështon', async () => {
  const codes = [];
  const shutdown = createShutdown({
    server: { close: (callback) => callback() },
    closeDatabase: async () => {
      throw new Error('dështoi');
    },
    exit: (code) => codes.push(code),
    log: silentLog,
  });

  await shutdown('SIGTERM');

  assert.deepEqual(codes, [1]);
});

test('ndalet me detyrim kur serveri nuk mbyllet me kohë', async () => {
  // Intervali e mban procesin gjallë, si një lidhje e hapur.
  const keepAlive = setInterval(() => {}, 1000);

  try {
    const code = await new Promise((resolve) => {
      const shutdown = createShutdown({
        server: { close() {} },
        closeDatabase: async () => {},
        timeoutMs: 50,
        exit: resolve,
        log: silentLog,
      });

      shutdown('SIGINT');
    });

    assert.equal(code, 1);
  } finally {
    clearInterval(keepAlive);
  }
});