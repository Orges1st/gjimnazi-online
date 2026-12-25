# gjimnazi-online

Platformë digjitale për nxënësit e shkollave të mesme në Kosovë. E shkurtër, profesionale dhe e qartë. 🎓

## Kërkesat

- Node.js 26 LTS
- PostgreSQL 18

## Databazat dhe rolet

| Roli | Përdorimi |
|---|---|
| `gjimnazi_app` | aplikacioni, te `gjimnazi_online` |
| `gjimnazi_test` | testet, vetëm te `gjimnazi_online_test` |
| `gjimnazi_migrator` | ndryshimet e skemës, tani vetëm te `gjimnazi_online_test` |

## ⚠️ Rreziku i lejeve PUBLIC

PostgreSQL u jep të gjitha roleve, përmes `PUBLIC`, lejet `CONNECT` dhe `TEMPORARY` te databazat ekzistuese. Faza A **nuk** i heq ato te `gjimnazi_online` dhe `postgres`. Prandaj `gjimnazi_test` dhe `gjimnazi_migrator` mbahen jashtë tyre **vetëm nga `pg_hba.conf`**.

Nëse rregullat humbin, ato role mund të lidhen me databazën e zhvillimit, të krijojnë tabela të përkohshme dhe të shohin emrat e tabelave e kolonave.

- Mos vendosni rregulla të tjera mbi katër rregullat e Gjimnazi Online.
- Pas riinstalimit, përmirësimit të PostgreSQL apo çdo ndryshimi të `pg_hba.conf`, përsëritni hapat 2 dhe 4 dhe testet e hapit 7.
- Mos i ktheni rregullat e vjetra derisa rolet e reja janë fshirë ose janë `NOLOGIN`.

Heqja e lejeve `PUBLIC` mbetet për fazën B.

## Konfigurimi i databazës

Ndiqni hapat me radhë dhe ndaluni te gabimi i parë. Komandat ekzekutohen nga dosja kryesore e projektit, në PowerShell.

```powershell
$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
$env:PGCLIENTENCODING = "UTF8"
function Invoke-Pg { & $psql -X -v ON_ERROR_STOP=1 -h localhost -U postgres -d postgres @args }
```

Skriptet kërkojnë që `gjimnazi_app` të ekzistojë dhe të jetë pronar i `gjimnazi_online`. Ato nuk i ndryshojnë.

### 0. Inspektimi para ndryshimeve

```powershell
Invoke-Pg -f backend/database/inspection/inspect-hba.sql | Tee-Object "$env:USERPROFILE\gjimnazi-hba-para.txt"
Invoke-Pg -f backend/database/inspection/check.sql | Tee-Object "$env:USERPROFILE\gjimnazi-para.txt"
Invoke-Pg -c "SHOW lc_messages;"
```

Ruajini këto dy skedarë jashtë projektit. Testet presin mesazhe serveri në anglisht (`lc_messages`).

### 1. Ndryshimi i pg_hba.conf

⚠️ Në Windows çdo ruajtje vlen menjëherë për lidhjet e reja. Një gabim në skedar mund t'i bllokojë të gjitha lidhjet e reja. Mbani hapur gjithë kohën një dritare tjetër me sesion `psql`:

```powershell
Invoke-Pg
```

Pastaj, në PowerShell **si administrator**:

```powershell
$hba = "C:\Program Files\PostgreSQL\18\data\pg_hba.conf"   # përdorni shtegun nga hapi 0
if (-not (Test-Path "$hba.gjimnazi.bak")) { Copy-Item $hba "$hba.gjimnazi.bak" }
notepad $hba
```

Shtoni këto rreshta **para** të gjitha rregullave ekzistuese:

```
host    gjimnazi_online_test    gjimnazi_test,gjimnazi_migrator    127.0.0.1/32    scram-sha-256
host    gjimnazi_online_test    gjimnazi_test,gjimnazi_migrator    ::1/128         scram-sha-256
host    all                     gjimnazi_test,gjimnazi_migrator    0.0.0.0/0       reject
host    all                     gjimnazi_test,gjimnazi_migrator    ::/0            reject
```

### 2. Verifikimi pas ndryshimit

Menjëherë pas ruajtjes:

```powershell
Invoke-Pg -f backend/database/inspection/inspect-hba.sql
```

Kontrolloni:

- katër rregullat e reja kanë `rule_number` 1–4;
- rregullat e mëparshme janë të gjitha aty, pas tyre;
- kolona `error` është bosh në çdo rresht;
- komanda u lidh, pra hyrja si `postgres` punon;
- aplikacioni niset dhe `http://localhost:3000/api/health` kthen `200`.

Nëse diçka nuk përputhet, kthejeni menjëherë kopjen (PowerShell si administrator):

```powershell
Copy-Item "$hba.gjimnazi.bak" $hba -Force
```

### 3. Rolet dhe databaza test

Ekzekutojini një nga një:

```powershell
Invoke-Pg -f backend/database/setup/01-roles.sql
Invoke-Pg -f backend/database/setup/02-test-database.sql
Invoke-Pg -f backend/database/setup/verify-phase-a.sql
```

Verifikimi duhet të përfundojë me `Verifikimi i fazës A kaloi.` Ai ekzekutohet para hapit 5; pas aktivizimit dështon qëllimisht me `ka tashmë LOGIN`.

### 4. Provat e refuzimit

Kryejini para aktivizimit dhe përsëritini pas tij. Ato provojnë të dy rolet, IPv4 dhe IPv6:

```powershell
foreach ($role in "gjimnazi_migrator", "gjimnazi_test") {
  foreach ($address in "127.0.0.1", "::1") {
    foreach ($database in "gjimnazi_online", "postgres") {
      Write-Host "--- $role @ $address -> $database"
      & $psql -X -w -h $address -U $role -d $database -c "SELECT 1"
    }
  }
}
```

Të tetë provat duhet të japin `pg_hba.conf rejects connection`. Çdo rezultat tjetër është dështim, përfshirë `no password supplied`, `is not permitted to log in` dhe `no pg_hba.conf entry`. Në këtë rast mos vazhdoni.

### 5. Aktivizimi i hyrjes

Vetëm pasi hapat 3 dhe 4 të kalojnë, brenda `Invoke-Pg`. Përdorni fjalëkalime të gjata me shkronja dhe numra, që nuk kërkojnë kodim në URL.

```sql
\password gjimnazi_test
\password gjimnazi_migrator
ALTER ROLE gjimnazi_test LOGIN;
ALTER ROLE gjimnazi_migrator LOGIN;
```

Përsëritni provat e hapit 4. Pastaj provoni lidhjet e lejuara (kërkohet fjalëkalimi):

```powershell
foreach ($role in "gjimnazi_migrator", "gjimnazi_test") {
  foreach ($address in "127.0.0.1", "::1") {
    & $psql -X -h $address -U $role -d gjimnazi_online_test -c "SELECT current_database(), current_user"
  }
}
```

### 6. Krijimi i backend/.env.test

```powershell
if (-not (Test-Path backend\.env.test)) {
  Set-Content backend\.env.test -Encoding ascii -Value "TEST_DATABASE_URL=postgres://gjimnazi_test:NDRYSHOJE_FJALEKALIMIN@localhost:5432/gjimnazi_online_test"
}
notepad backend\.env.test
```

Zëvendësoni `NDRYSHOJE_FJALEKALIMIN` në Notepad. Shenjat speciale duhen koduar (`@` → `%40`, `#` → `%23`, `%` → `%25`). Skedari nuk publikohet.

### 7. Testet dhe kontrolli përfundimtar

```powershell
cd backend
npm.cmd run test:db
npm.cmd test
cd ..
Invoke-Pg -f backend/database/inspection/check.sql
```

Krahasoni me daljen e hapit 0: pronari dhe lejet e `gjimnazi_online` duhet të jenë të njëjta.

## Rollback

Renditja është e detyrueshme. Fshini vetëm rolet dhe databazën e krijuara nga kjo procedurë, dhe vetëm kur nuk kanë të dhëna që ju duhen.

1. Fshini `backend\.env.test`.
2. Çaktivizoni hyrjen dhe mbyllni sesionet:

```powershell
Invoke-Pg -c "ALTER ROLE gjimnazi_test NOLOGIN;"
Invoke-Pg -c "ALTER ROLE gjimnazi_migrator NOLOGIN;"
Invoke-Pg -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename IN ('gjimnazi_test', 'gjimnazi_migrator');"
```

3. Fshini databazën test dhe rolet:

```powershell
Invoke-Pg -c "DROP DATABASE gjimnazi_online_test;"
Invoke-Pg -c "DROP ROLE gjimnazi_test;"
Invoke-Pg -c "DROP ROLE gjimnazi_migrator;"
```

4. **Në fund** ktheni `pg_hba.conf` (PowerShell si administrator):

```powershell
$hba = "C:\Program Files\PostgreSQL\18\data\pg_hba.conf"
Copy-Item "$hba.gjimnazi.bak" $hba -Force
```

Nëse `pg_hba.conf` është dëmtuar dhe nuk lidheni dot, ktheni fillimisht kopjen dhe menjëherë pas saj kryeni hapin 2 të rollback-ut.

Kopja mund të jetë e vjetër nëse e keni ndryshuar skedarin më vonë. Atëherë hiqni me dorë vetëm katër rreshtat.

## Konfigurimi i aplikacionit

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Hapni `backend/.env` dhe vendosni fjalëkalimin te `DATABASE_URL`. Ky skedar nuk publikohet.

## Ekzekutimi lokal

Nga dosja `backend`:

```powershell
npm.cmd install
npm.cmd run dev
```

Faqja: http://localhost:3000. Serveri ndalet me `Ctrl + C`.

`GET /api/health` kthen `200` kur databaza punon dhe `503` kur nuk punon.

## Testet

Nga dosja `backend`:

- `npm.cmd test` ekzekuton të gjitha testet. Testet e databazës anashkalohen kur mungon `TEST_DATABASE_URL`.
- `npm.cmd run test:db` ekzekuton vetëm testet e databazës dhe dështon kur mungon konfigurimi.

`TEST_DATABASE_URL` lexohet nga `backend/.env.test`; një variabël me të njëjtin emër që ekziston në terminal ka përparësi. Testet nuk përdorin `DATABASE_URL`. Ato pranojnë vetëm rolin `gjimnazi_test`, databazën `gjimnazi_online_test`, adresën `localhost` ose `127.0.0.1` dhe portën 5432 (ose pa port).

**Kufizim:** `localhost` mund të jetë një tunel (SSH, proxy) drejt një serveri të largët, dhe testet nuk e zbulojnë këtë. Kufizimi i portës nuk do ta parandalonte. Mos i ekzekutoni testet kur porta e PostgreSQL përcillet diku tjetër.

## Migrimet

Ndryshimet e skemës ruhen te `backend/database/migrations/` dhe ekzekutohen vetëm me dorë, kurrë nga serveri.

⚠️ **Ende mos i ekzekutoni.** Rolet që kërkon runner-i krijohen në fazën B. `test` përdoret nga faza B7, `dev` nga B8.

Rregullat, kontrollet dhe komandat: [backend/database/migrations/README.md](backend/database/migrations/README.md).

## Struktura

- `frontend/` – HTML, CSS dhe JavaScript Vanilla
- `backend/` – serveri Node.js me Express dhe PostgreSQL
- `backend/database/inspection/` – kontrolle që vetëm lexojnë
- `backend/database/setup/` – rolet dhe lejet
- `backend/database/migrations/` – ndryshimet e skemës