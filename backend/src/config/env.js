// Të gjitha cilësimet e aplikacionit lexohen vetëm këtu.
// Ky modul nuk ngarkon asnjë skedar .env (shikoni load-env.js).
export function parseEnv(source) {
  const port = Number(source.PORT ?? 3000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT duhet të jetë një numër nga 1 deri në 65535.');
  }

  return {
    port,
    // Vlera bosh nuk duhet ta hapë serverin në gjithë rrjetin.
    host: source.HOST?.trim() || '127.0.0.1',
    isProduction: source.NODE_ENV === 'production',
    // Kontrollohet te database.js, vetëm kur nevojitet databaza.
    databaseUrl: source.DATABASE_URL,
  };
}

export const env = parseEnv(process.env);