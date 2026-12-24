import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection, pool } from './config/database.js';
import { startServer } from './start-server.js';
import { describeError } from './utils/describe-error.js';

try {
  const { database } = await startServer({
    app: createApp({ checkDatabase: checkDatabaseConnection }),
    checkDatabase: checkDatabaseConnection,
    host: env.host,
    port: env.port,
  });

  console.log(`PostgreSQL u lidh: ${database.database}`);
  console.log(`Gjimnazi Online po punon te http://localhost:${env.port}`);
} catch (error) {
  console.error('Serveri nuk u nis:', describeError(error));
  await pool.end();
  process.exit(1);
}