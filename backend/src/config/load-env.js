// Ngarkon backend/.env. Importohet VETËM nga server.js, kurrë nga testet.
import { loadEnvFileIfPresent } from './load-env-file.js';

loadEnvFileIfPresent(new URL('../../.env', import.meta.url));