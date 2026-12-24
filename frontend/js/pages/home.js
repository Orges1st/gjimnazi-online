import { apiGet } from '../api/client.js';

const statusElement = document.querySelector('#server-status');

try {
  await apiGet('/health');
  statusElement.textContent = 'Serveri është i lidhur.';
} catch {
  statusElement.textContent = 'Serveri nuk po përgjigjet.';
}