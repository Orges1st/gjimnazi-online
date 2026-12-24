// Të gjitha kërkesat drejt backend-it kalojnë nga ky skedar.
export async function apiGet(path) {
  const response = await fetch(`/api${path}`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Kërkesa dështoi me kodin ${response.status}.`);
  }

  return response.json();
}