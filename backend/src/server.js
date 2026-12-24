import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.port, env.host, (error) => {
  if (error) {
    console.error('Serveri nuk u nis:', error.message);
    process.exit(1);
  }

  console.log(`Gjimnazi Online po punon te http://localhost:${env.port}`);
});