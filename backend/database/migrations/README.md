# Migrimet e databazës

Ky dosje mban ndryshimet e skemës. Ende nuk ka asnjë migrim.

## Rregullat

- Emri: `NNNN_pershkrimi.sql`, p.sh. `0001_klasat.sql` (vetëm shkronja të vogla, numra dhe `_`).
- Një migrim i aplikuar **nuk ndryshohet, nuk riemërtohet dhe nuk fshihet**. Ndryshimet bëhen me migrim të ri.
- Numri i ri duhet të jetë më i madh se ai i fundit i aplikuar.
- Kodimi duhet të jetë **UTF-8** (me ose pa BOM). Skedarët në Windows-1252 ose UTF-16 refuzohen. Në VS Code kontrolloni shiritin poshtë: `UTF-8`.
- Skedari mund të ketë disa komanda. I gjithë skedari ekzekutohet në një transaksion.
- Nuk lejohen `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `CREATE INDEX CONCURRENTLY`, `VACUUM`, `COPY ... FROM STDIN` dhe komandat e psql (`\...`).
- Tabelat nuk marrin vetvetiu leje për aplikacionin. Jepini brenda migrimit:

```sql
DO $$ BEGIN
  EXECUTE format('GRANT SELECT ON public.shembull TO %I',
                 current_setting('gjimnazi.runtime_role'));
END $$;
```

- Çdo migrim ka të drejtat e pronarit të databazës, prandaj rishikohet para aplikimit (sidomos funksionet `SECURITY DEFINER`).

## Kontrollet para çdo ekzekutimi

Runner-i ndalet nëse:

- roli i lidhur nuk është migratori i objektivit dhe pronari i databazës;
- migratori ka atribute administratori (`SUPERUSER`, `CREATEDB`, `CREATEROLE`, `REPLICATION`, `BYPASSRLS`) ose ndonjë anëtarësi, në cilindo drejtim;
- roli runtime mungon, ka atribute administratori ose është anëtar i një roli tjetër (ai mund të ketë anëtarë).

`LOGIN`/`NOLOGIN` nuk kontrollohet.

## Timeout-et

Çdo lidhje: 5 s për lidhjen, 5 s për një bllokim, 60 s për komandë, 10 s për transaksion pa punë. Një skedar migrimi ka gjithsej 60 s.

## Përdorimi (nga `backend`)

```powershell
node scripts/migrate.js status dev
node scripts/migrate.js up dev
```

`dev` lexon `backend/.env.migrate` (`MIGRATION_DATABASE_URL`). `test` lexon
`backend/.env.test` (`TEST_MIGRATOR_DATABASE_URL`). Adresa duhet të jetë `localhost` ose `127.0.0.1`,
porta 5432 (ose pa port), pa parametra. Serveri nuk ekzekuton kurrë migrime.

**Mos e përdorni `up` para se të miratohen fazat e databazës (B7 për `test`, B8 për `dev`).**
