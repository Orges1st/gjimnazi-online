// AggregateError (p.sh. kur dështojnë ::1 dhe 127.0.0.1) e ka mesazhin bosh,
// prandaj mblidhen detajet e secilit gabim.
export function describeError(error) {
  const causes = error.errors ?? [error];
  const details = causes
    .map((cause) => cause.message || cause.code)
    .filter(Boolean)
    .join('; ');

  return details || error.code || 'Gabim i panjohur';
}