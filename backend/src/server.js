import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection, pool } from './config/database.js';

const app = createApp();

async function startServer() {
  try {
    const database = await checkDatabaseConnection();

    console.log(`PostgreSQL connected: ${database.database}`);

    const server = app.listen(env.port, env.host, () => {
      console.log(
        `Gjimnazi Online po punon te http://localhost:${env.port}`,
      );
    });

    server.on('error', async (error) => {
      console.error('Serveri nuk u nis:', error.message);
      await pool.end();
      process.exit(1);
    });
  } catch (error) {
    console.error('Lidhja me databazën dështoi:', error.message);
    await pool.end();
    process.exit(1);
  }
}

startServer();