// Load environment variables from backend/.env
process.loadEnvFile(new URL('../../.env', import.meta.url));

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be between 1 and 65535.');
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required.');
}

export const env = {
  port,
  host: process.env.HOST ?? '127.0.0.1',
  isProduction: process.env.NODE_ENV === 'production',
  databaseUrl: process.env.DATABASE_URL,
};