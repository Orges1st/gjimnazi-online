# gjimnazi-online

Platformë digjitale për nxënësit e shkollave të mesme në Kosovë. E shkurtër, profesionale dhe e qartë. 🎓

## Kërkesat

- Node.js 26 LTS
- PostgreSQL 18

## Krijimi i databazës (vetëm herën e parë)

Hapni `psql` si përdoruesi `postgres`:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h localhost -U postgres
```

Brenda `psql` ekzekutoni rreshtat një nga një. `\password` e kërkon fjalëkalimin pa e shfaqur:

```sql
CREATE ROLE gjimnazi_app LOGIN;
\password gjimnazi_app
CREATE DATABASE gjimnazi_online OWNER gjimnazi_app;
\q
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

Testi i lidhjes reale anashkalohet nëse mungon `DATABASE_URL`.

## Struktura

- `frontend/` – HTML, CSS dhe JavaScript Vanilla
- `backend/` – serveri Node.js me Express dhe PostgreSQL