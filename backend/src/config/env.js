// Të gjitha cilësimet e mjedisit lexohen vetëm këtu.
import { loadEnvFileIfPresent } from './load-env-file.js';

loadEnvFileIfPresent(new URL('../../.env', import.meta.url));

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT duhet të jetë një numër nga 1 deri në 65535.');
}

export const env = {
  port,
  // Gjatë zhvillimit serveri pranon lidhje vetëm nga ky kompjuter.
  host: process.env.HOST ?? '127.0.0.1',
  isProduction: process.env.NODE_ENV === 'production',
  // Kontrollohet te database.js, vetëm kur nevojitet databaza.
  databaseUrl: process.env.DATABASE_URL,
};