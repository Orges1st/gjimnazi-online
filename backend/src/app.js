import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createHealthRouter } from './modules/health/health.routes.js';

const frontendDir = path.resolve(import.meta.dirname, '../../frontend');

export function createApp({ checkDatabase }) {
  const app = express();

  // Header-at e sigurisë. Lejohen vetëm burimet nga vetë faqja jonë.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'style-src': ["'self'"],
          'font-src': ["'self'"],
          // HTTPS detyrohet vetëm në prodhim; lokalisht përdoret HTTP.
          'upgrade-insecure-requests': env.isProduction ? [] : null,
        },
      },
      strictTransportSecurity: env.isProduction,
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', createHealthRouter(checkDatabase));

  // Çdo adresë tjetër nën /api që nuk ekziston.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Burimi nuk u gjet.' });
  });

  app.use(express.static(frontendDir));

  // Gabimet nuk i tregojnë përdoruesit detaje të brendshme.
  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    const status = error.status >= 400 && error.status < 500 ? error.status : 500;

    if (status === 500) {
      console.error(error);
    }

    res.status(status).json({
      error: status === 500 ? 'Ndodhi një gabim në server.' : 'Kërkesë e pavlefshme.',
    });
  });

  return app;
}