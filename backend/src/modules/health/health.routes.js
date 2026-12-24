import { Router } from 'express';
import { describeError } from '../../utils/describe-error.js';

// Tregon nëse serveri dhe databaza po punojnë.
export function createHealthRouter(checkDatabase) {
  const router = Router();

  router.get('/', async (req, res) => {
    res.set('Cache-Control', 'no-store');

    try {
      await checkDatabase();
      res.json({ status: 'ok', database: 'ok' });
    } catch (error) {
      // Detajet shkruhen vetëm në terminal, jo në përgjigje.
      console.error('Kontrolli i databazës dështoi:', describeError(error));
      res.status(503).json({ status: 'error', database: 'unavailable' });
    }
  });

  return router;
}