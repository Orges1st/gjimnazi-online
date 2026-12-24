# gjimnazi-online

Platformë digjitale për nxënësit e shkollave të mesme në Kosovë. E shkurtër, profesionale dhe e qartë. 🎓

## Kërkesat

- Node.js 26 LTS
- PostgreSQL 18 (përdoret nga hapi 2.2)

## Ekzekutimi lokal (PowerShell)

```powershell
cd backend
npm.cmd install
npm.cmd run dev
```

Pastaj hapni http://localhost:3000. Serveri ndalet me `Ctrl + C`.

## Testet

```powershell
cd backend
npm.cmd test
```

## Struktura

- `frontend/` – HTML, CSS dhe JavaScript Vanilla
- `backend/` – serveri Node.js me Express