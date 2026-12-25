// Përdorimi: node scripts/migrate.js <status|up> <dev|test>
import pg from 'pg';
import { loadEnvFileIfPresent } from '../src/config/load-env-file.js';
import { migrationClientConfig } from '../src/migrations/client-config.js';
import { loadMigrations } from '../src/migrations/files.js';
import { getStatus, runUp } from '../src/migrations/run.js';
import { getTarget, readTargetUrl } from '../src/migrations/target.js';
import { describeError } from '../src/utils/describe-error.js';

async function main([command, targetName, ...rest]) {
  if (!['status', 'up'].includes(command) || rest.length > 0) {
    throw new Error('Përdorimi: node scripts/migrate.js <status|up> <dev|test>');
  }

  const target = getTarget(targetName);

  // Ngarkohet vetëm skedari i objektivit; kurrë backend/.env.
  loadEnvFileIfPresent(new URL(`../${target.envFile}`, import.meta.url));
  const connectionString = readTargetUrl(target, process.env);
  const migrations = await loadMigrations();

  const connect = async () => {
    const client = new pg.Client(migrationClientConfig(connectionString));
    // Pa këtë, ndërprerja e një lidhjeje në pritje do ta rrëzonte procesin.
    client.on('error', (error) => {
      console.error('Lidhja u ndërpre:', describeError(error));
    });
    await client.connect();
    return client;
  };

  const options = { connect, target, migrations };

  if (command === 'status') {
    const { appliedCount, pending } = await getStatus(options);
    console.log(`Të aplikuara: ${appliedCount}. Në pritje: ${pending.length}.`);
    pending.forEach((migration) => console.log(`  ${migration.name}`));
    return;
  }

  const done = await runUp({ ...options, log: console.log });
  console.log(`Përfundoi. Migrime të aplikuara tani: ${done.length}.`);
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(describeError(error));
  process.exitCode = 1;
}
