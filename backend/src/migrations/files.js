// Lexon skedarët e migrimeve. Nuk lidhet me databazën.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

export const migrationsDirectory = new URL(
  '../../database/migrations/',
  import.meta.url,
);

const fileNamePattern = /^(\d{4})_[a-z0-9]+(?:_[a-z0-9]+)*\.sql$/;

// fatal: bajtet e pavlefshme hedhin gabim, në vend që të bëhen "\uFFFD".
const utf8 = new TextDecoder('utf-8', { fatal: true });

function decodeSql(bytes, name) {
  let text;

  try {
    text = utf8.decode(bytes);
  } catch (error) {
    throw new Error(`Migrimi nuk është UTF-8 i vlefshëm: ${name}`, {
      cause: error,
    });
  }

  // UTF-16 pa BOM kalon si UTF-8, por lë bajte NUL që PostgreSQL i refuzon.
  if (text.includes('\0')) {
    throw new Error(`Migrimi përmban bajte NUL (mos përdorni UTF-16): ${name}`);
  }

  return text;
}

// Checksum-i nuk duhet të ndryshojë nga BOM ose fundet e rreshtave të Windows.
export function normalizeSql(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

export function checksum(sql) {
  return createHash('sha256').update(sql, 'utf8').digest('hex');
}

export async function loadMigrations(directory = migrationsDirectory) {
  const migrations = [];
  const names = await readdir(directory);

  for (const name of names.sort()) {
    if (!name.toLowerCase().endsWith('.sql')) {
      continue;
    }

    // Një emër i gabuar nuk anashkalohet në heshtje.
    const match = fileNamePattern.exec(name);
    const version = match ? Number(match[1]) : 0;

    if (version === 0) {
      throw new Error(`Emër i pavlefshëm migrimi: ${name}`);
    }

    if (migrations.some((migration) => migration.version === version)) {
      throw new Error(`Numër i përsëritur migrimi: ${name}`);
    }

    const bytes = await readFile(new URL(name, directory));
    const sql = normalizeSql(decodeSql(bytes, name));

    if (!sql.trim()) {
      throw new Error(`Migrim bosh: ${name}`);
    }

    migrations.push({ version, name, sql, checksum: checksum(sql) });
  }

  return migrations;
}
