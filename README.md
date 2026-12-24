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

Renditja është e detyrueshme. Komandat ekzekutohen nga dosja kryesore:

```powershell
$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
$env:PGCLIENTENCODING = "UTF8"
```

### 1. Izolimi te pg_hba.conf

⚠️ Në Windows çdo ruajtje vlen menjëherë për lidhjet e reja. Ekzekutoni `backend/database/inspection/inspect-hba.sql`, mbani hapur një sesion `psql` si `postgres` dhe ruani një kopje të skedarit.

Para rregullave ekzistuese shtoni:

```
host    gjimnazi_online_test    gjimnazi_test,gjimnazi_migrator    127.0.0.1/32    scram-sha-256
host    gjimnazi_online_test    gjimnazi_test,gjimnazi_migrator    ::1/128         scram-sha-256
host    all                     gjimnazi_test,gjimnazi_migrator    0.0.0.0/0       reject
host    all                     gjimnazi_test,gjimnazi_migrator    ::/0            reject
```

### 2. Rolet dhe databaza test

`gjimnazi_app` dhe `gjimnazi_online` duhet të ekzistojnë; skriptet nuk i ndryshojnë.

```powershell
& $psql -h localhost -U postgres -d postgres -f backend/database/setup/01-roles.sql
& $psql -h localhost -U postgres -d postgres -f backend/database/setup/02-test-database.sql
& $psql -h localhost -U postgres -d postgres -f backend/database/setup/verify-phase-a.sql
```

### 3. Aktivizimi i hyrjes

Vetëm pasi verifikimi të kalojë, brenda `psql`:

```sql
\password gjimnazi_test
\password gjimnazi_migrator
ALTER ROLE gjimnazi_test LOGIN;
ALTER ROLE gjimnazi_migrator LOGIN;
```

## Konfigurimi

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Hapni `backend/.env` dhe vendosni fjalëkalimin te `DATABASE_URL`. Ky skedar nuk publikohet.

## Ekzekutimi lokal

```powershell
cd backend
npm.cmd install
npm.cmd run dev
```

Faqja: http://localhost:3000. Serveri ndalet me `Ctrl + C`.

`GET /api/health` kthen `200` kur databaza punon dhe `503` kur nuk punon.

## Testet

```powershell
cd backend
npm.cmd test
```

`npm.cmd run test:db` ekzekuton vetëm testet e databazës dhe dështon kur mungon konfigurimi.

Testet e databazës lexojnë vetëm `TEST_DATABASE_URL` nga `backend/.env.test` dhe anashkalohen kur mungon. Ato pranojnë vetëm rolin `gjimnazi_test` dhe databazën lokale `gjimnazi_online_test`.

## Struktura

- `frontend/` – HTML, CSS dhe JavaScript Vanilla
- `backend/` – serveri Node.js me Express dhe PostgreSQL
- `backend/database/inspection/` – kontrolle që vetëm lexojnë
- `backend/database/setup/` – rolet dhe lejet