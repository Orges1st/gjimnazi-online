# Migrimet e databazës

Ky dosje mban ndryshimet e skemës. Ende nuk ka asnjë migrim.

## Rregullat

- Emri: `NNNN_pershkrimi.sql`, p.sh. `0001_klasat.sql` (vetëm shkronja të vogla, numra dhe `_`).
- Një migrim i aplikuar **nuk ndryshohet, nuk riemërtohet dhe nuk fshihet**. Ndryshimet bëhen me migrim të ri.
- Numri i ri duhet të jetë më i madh se ai i fundit i aplikuar.
- Skedari mund të ketë disa komanda. I gjithë skedari ekzekutohet në një transaksion.
- Nuk lejohen `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `CREATE INDEX CONCURRENTLY`, `VACUUM`, `COPY ... FROM STDIN` dhe komandat e psql (`\...`).
- Tabelat nuk marrin vetvetiu leje për aplikacionin. Jepini brenda migrimit:

```sql
DO $$ BEGIN
  EXECUTE format('GRANT SELECT ON public.shembull TO %I',
                 current_setting('gjimnazi.runtime_role'));
END $$;
```

## Përdorimi (nga `backend`)

```powershell
node scripts/migrate.js status dev
node scripts/migrate.js up dev
```

`dev` lexon `backend/.env.migrate` (`MIGRATION_DATABASE_URL`). `test` lexon
`backend/.env.test` (`TEST_MIGRATOR_DATABASE_URL`). Serveri nuk ekzekuton kurrë migrime.

**Mos e përdorni `up` para se të miratohen fazat e databazës (B7 për `test`, B8 për `dev`).**
