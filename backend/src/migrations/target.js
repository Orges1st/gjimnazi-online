// Dy objektivat e lejuara. Çdo tjetër refuzohet, përfshirë serverët e largët.
export const targets = Object.freeze({
  dev: Object.freeze({
    envFile: '.env.migrate',
    variable: 'MIGRATION_DATABASE_URL',
    database: 'gjimnazi_online',
    user: 'gjimnazi_migrator',
    runtimeRole: 'gjimnazi_dev_runtime',
  }),
  test: Object.freeze({
    envFile: '.env.test',
    variable: 'TEST_MIGRATOR_DATABASE_URL',
    database: 'gjimnazi_online_test',
    user: 'gjimnazi_test_migrator',
    runtimeRole: 'gjimnazi_test_runtime',
  }),
});

const localHosts = ['localhost', '127.0.0.1'];
const databasePort = '5432';

export function getTarget(name) {
  if (!Object.hasOwn(targets, name ?? '')) {
    throw new Error('Objektivi duhet të jetë "dev" ose "test".');
  }

  return targets[name];
}

// Mesazhet nuk e përfshijnë kurrë adresën, sepse ajo përmban fjalëkalimin.
export function readTargetUrl(target, source) {
  const value = source[target.variable]?.trim();

  if (!value) {
    throw new Error(`Mungon ${target.variable} (backend/${target.envFile}).`);
  }

  let url;
  let database;
  let user;

  try {
    url = new URL(value);
    database = decodeURIComponent(url.pathname.slice(1));
    user = decodeURIComponent(url.username);
  } catch {
    throw new Error(`${target.variable} është i pavlefshëm. Kodoni shenjat speciale.`);
  }

  // Parametrat si ?host= do ta zëvendësonin adresën e kontrolluar.
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !localHosts.includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${target.variable} duhet të jetë lokale dhe pa parametra.`);
  }

  if (url.port !== '' && url.port !== databasePort) {
    throw new Error(`${target.variable} duhet të përdorë portën ${databasePort}.`);
  }

  if (database !== target.database || user !== target.user) {
    throw new Error(
      `${target.variable} duhet të përdorë rolin ${target.user} ` +
        `dhe databazën ${target.database}.`,
    );
  }

  // Pa port në adresë, "pg" do të përdorte variablën PGPORT nga mjedisi.
  url.port = databasePort;

  return url.href;
}
