// Krahason skedarët me migrimet e regjistruara. Funksion i pastër.
export function planMigrations(files, applied) {
  const byVersion = new Map(files.map((file) => [file.version, file]));
  const appliedVersions = new Set();
  let latest = 0;

  for (const row of applied) {
    const file = byVersion.get(row.version);

    if (!file) {
      throw new Error(`Mungon skedari i një migrimi të aplikuar: ${row.name}`);
    }

    if (file.name !== row.name) {
      throw new Error(`Migrimi i aplikuar u riemërtua: ${row.name} -> ${file.name}`);
    }

    if (file.checksum !== row.checksum) {
      throw new Error(`Migrimi i aplikuar ka ndryshuar: ${row.name}`);
    }

    appliedVersions.add(row.version);
    latest = Math.max(latest, row.version);
  }

  const pending = files
    .filter((file) => !appliedVersions.has(file.version))
    .sort((a, b) => a.version - b.version);

  const late = pending.find((file) => file.version < latest);

  if (late) {
    throw new Error(`Migrim jashtë radhe: ${late.name} (i fundit: ${latest}).`);
  }

  return { pending, appliedCount: appliedVersions.size };
}
