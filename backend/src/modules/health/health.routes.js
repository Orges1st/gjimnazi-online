import { Router } from 'express';

export const healthRouter = Router();

// Tregon nëse serveri po punon. Databaza shtohet në hapin 2.2.
healthRouter.get('/', (req, res) => {
  res.json({ status: 'ok' });
});