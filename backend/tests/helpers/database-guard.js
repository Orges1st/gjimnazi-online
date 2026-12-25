// Testet pranojnë vetëm një databazë lokale me emër të saktë dhe rolin e testeve.
export const testDatabase = 'gjimnazi_online_test';
export const testRole = 'gjimnazi_test';
const localHosts = ['localhost', '127.0.0.1'];
// KUJDES: localhost mund të jetë tunel drejt një serveri të largët.
// Kontrolli i hostit dhe portës nuk e provon vetvetiu vendndodhjen e serverit.
const databasePort = '5432';

export function assertTestTarget({ database, user }) {
  if (database !== testDatabase) {
    throw new Error(`Testet u ndalën: databaza duhet të jetë ${testDatabase}.`);
  }

  if (user !== testRole) {
    throw new Error(`Testet u ndalën: roli duhet të jetë ${testRole}.`);
  }
}

// Kodi 28000 nuk mjafton: e japin edhe një rol NOLOGIN dhe mungesa e rregullit.
// Mesazhi pritet në anglisht; në gjuhë tjetër testi dështon, nuk kalon.
export function isHbaRejection(error) {
  return (
    error?.code === '28000' &&
    error.message.includes('pg_hba.conf rejects connection')
  );
}

export function readTestDatabaseUrl(source) {
  const value = source.TEST_DATABASE_URL?.trim();

  if (!value) {
    return null;
  }

  let url;
  let target;

  try {
    url = new URL(value);
    target = {
      database: decodeURIComponent(url.pathname.slice(1)),
      user: decodeURIComponent(url.username),
    };
  } catch {
    // Gabimi origjinal nuk përcillet, sepse përmban adresën me fjalëkalim.
    throw new Error('TEST_DATABASE_URL është i pavlefshëm. Kodoni shenjat speciale.');
  }

  // Parametrat si ?host= do ta zëvendësonin adresën e kontrolluar.
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !localHosts.includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error('TEST_DATABASE_URL duhet të jetë lokale dhe pa parametra.');
  }

  if (url.port !== '' && url.port !== databasePort) {
    throw new Error(`TEST_DATABASE_URL duhet të përdorë portën ${databasePort}.`);
  }

  assertTestTarget(target);

  // Parandalon ndikimin e PGPORT kur porta mungon në URL.
  url.port = databasePort;

  return url.href;
}
