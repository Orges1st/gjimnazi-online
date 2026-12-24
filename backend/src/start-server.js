import { describeError } from './utils/describe-error.js';

// Kontrollon databazën dhe pastaj hap portën. Nëse diçka dështon, hedh gabim.
export async function startServer({ app, checkDatabase, host, port }) {
  let database;

  try {
    database = await checkDatabase();
  } catch (error) {
    throw new Error(`Lidhja me databazën dështoi: ${describeError(error)}`, {
      cause: error,
    });
  }

  // Express 5 e thërret këtë funksion edhe kur porta nuk mund të hapet.
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(port, host, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve(listener);
      }
    });
  });

  return { server, database };
}