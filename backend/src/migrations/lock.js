// Bllokimet që ndalojnë dy ekzekutime të migrimeve njëkohësisht.

// Bllokimi i sesionit: mbahet nga lidhja e veçantë gjatë gjithë ekzekutimit.
export const lockKey = Object.freeze([20261225, 1]);
// Bllokimi i transaksionit: mbahet nga vetë lidhja që ekzekuton migrimin.
export const migrationLockKey = Object.freeze([20261225, 2]);

// Pyet serverin nëse KY sesion e mban ende bllokimin.
const lockHeldSql = `
  SELECT EXISTS (
    SELECT 1 FROM pg_locks
     WHERE locktype = 'advisory' AND pid = pg_backend_pid() AND granted
       AND classid = $1::integer::oid AND objid = $2::integer::oid
       AND objsubid = 2
  ) AS held`;

async function withTimeout(promise, milliseconds) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Kontrolli i bllokimit nuk u përgjigj.')),
      milliseconds,
    );
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Pasi humbet një herë, bllokimi nuk konsiderohet më kurrë i vlefshëm.
export function watchLock(client, { timeoutMs = 5000 } = {}) {
  let lost = null;
  const markLost = (reason) => {
    lost ??= reason;
  };
  const lostError = () =>
    new Error(`Humbi bllokimi i migrimeve: ${lost.message}`, { cause: lost });

  client.on('error', markLost);
  client.on('end', () => markLost(new Error('lidhja u mbyll.')));

  return {
    get lost() {
      return lost !== null;
    },

    // Hedh gabim nëse bllokimi nuk mund të VËRTETOHET.
    async assertHeld() {
      if (!lost) {
        try {
          const { rows } = await withTimeout(
            client.query(lockHeldSql, [...lockKey]),
            timeoutMs,
          );

          if (rows[0]?.held !== true) {
            markLost(new Error('serveri nuk e tregon më bllokimin.'));
          }
        } catch (error) {
          markLost(error);
        }
      }

      if (lost) {
        throw lostError();
      }
    },
  };
}
