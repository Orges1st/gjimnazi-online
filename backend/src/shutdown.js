import { describeError } from './utils/describe-error.js';

// Ndal pranimin e kërkesave, pret ato në vazhdim dhe pastaj mbyll databazën.
export function createShutdown({
  server,
  closeDatabase,
  timeoutMs = 10000,
  exit = process.exit,
  log = console,
}) {
  let started = false;

  return async function shutdown(signal) {
    if (started) {
      return;
    }

    started = true;
    log.log(`U pranua ${signal}. Po mbyllet serveri…`);

    const timer = setTimeout(() => {
      log.error('Mbyllja zgjati tepër. Procesi po ndalet me detyrim.');
      exit(1);
    }, timeoutMs);
    timer.unref();

    let exitCode = 0;

    try {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      log.error('Gabim gjatë mbylljes së serverit:', describeError(error));
      exitCode = 1;
    }

    try {
      await closeDatabase();
    } catch (error) {
      log.error('Gabim gjatë mbylljes së databazës:', describeError(error));
      exitCode = 1;
    }

    clearTimeout(timer);
    exit(exitCode);
  };
}