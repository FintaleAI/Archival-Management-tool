# Archival Management Tool Run Guide

This guide is the simplest way to run the project locally on Windows and understand what each part does.

## 1. What this project is

This repository contains:

- `backend/` - Node.js + Express API
- `frontend/` - React + Vite web app
- `backend/archival.db` - SQLite database file
- `sample-data/` - sample import generator and format notes
- `setup.bat` - one-click Windows setup script

The app is designed to run as:

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

## 2. Prerequisites

Install these first:

- Node.js 18 or newer
- npm 9 or newer

Check them:

```powershell
node --version
npm --version
```

If PowerShell blocks `npm` with an execution-policy error, use `npm.cmd` instead:

```powershell
npm.cmd --version
```

## 3. Fastest way to run

From the project root:

```powershell
.\setup.bat
```

What `setup.bat` does:

- checks Node and npm
- installs backend dependencies if needed
- installs frontend dependencies if needed
- creates `backend/.env` from `backend/.env.example` if missing
- runs the database seed script
- generates sample Excel data
- starts backend in a new terminal window
- starts frontend in a new terminal window
- opens the browser

If this works, open:

- `http://localhost:3000`

## 4. Manual run steps

### Backend

Open a terminal in the project root and run:

```powershell
cd backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd install
node .\database\seed.js
node .\server.js
```

Backend should start on:

- `http://localhost:5000`

Test it:

```powershell
Invoke-WebRequest http://localhost:5000/api/health
```

### Frontend

Open a second terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Frontend should start on:

- `http://localhost:3000`

## 5. Login credentials

These are seeded by `backend/database/seed.js`:

- Super Admin: `admin` / `Admin@123`
- Controller Admin: `finance_ctrl` / `Test@1234`
- Controller Admin: `hr_ctrl` / `Test@1234`
- Archival User: `john_arch` / `Test@1234`
- Archival User: `jane_arch` / `Test@1234`
- Archival User: `proc_arch` / `Test@1234`
- HOD Viewer: `hod_finance` / `Test@1234`

## 6. Environment file

Backend environment template already exists at:

- `backend/.env.example`

Important values:

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=archival_jwt_secret_change_in_production_2024_xK9mP3qR7wL2
JWT_EXPIRES_IN=8h
FRONTEND_URL=http://localhost:3000
DB_PATH=./archival.db
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=50
```

For local use, the defaults are fine.

## 7. How the frontend talks to the backend

The frontend uses a Vite proxy in `frontend/vite.config.js`:

- requests to `/api` are forwarded to `http://localhost:5000`

That means:

- keep backend on port `5000`
- keep frontend on port `3000`

## 8. Database and seeded data

Database file:

- `backend/archival.db`

Seeder:

- `backend/database/seed.js`

Seed behavior:

- creates default departments
- creates demo users
- creates sample master records
- creates sample archive log data

Important note:

- if the database already contains records, parts of the seed script skip inserting duplicates

## 9. Sample import file

Useful files:

- `sample-data/generate_sample.js`
- `sample-data/README_sample_format.txt`

The setup script attempts to generate:

- `sample-data/sample_master.xlsx`

You can use that file in the Master Import screen.

## 10. Common commands

### Start backend in dev mode

```powershell
cd backend
npm.cmd run dev
```

### Start frontend

```powershell
cd frontend
npm.cmd run dev
```

### Build frontend

```powershell
cd frontend
npm.cmd run build
```

### Reseed database

```powershell
cd backend
node .\database\seed.js
```

## 11. Troubleshooting

### `npm : ... npm.ps1 cannot be loaded`

Use:

```powershell
npm.cmd install
npm.cmd run dev
```

instead of `npm install` and `npm run dev` in PowerShell.

### `better-sqlite3` or `NODE_MODULE_VERSION` error on backend startup

If you see an error like:

- `better_sqlite3.node was compiled against a different Node.js version`

run:

```powershell
cd backend
npm.cmd rebuild better-sqlite3
```

Then start the backend again:

```powershell
node .\server.js
```

This project was successfully started locally after rebuilding `better-sqlite3` for the current Node.js version.

### Port 3000 or 5000 already in use

Close old terminals running the project, then retry.

You can check ports with:

```powershell
netstat -ano | findstr :3000
netstat -ano | findstr :5000
```

### Login works but pages fail to load

Check:

- backend terminal is still running
- frontend terminal is still running
- `http://localhost:5000/api/health` returns JSON

### CORS or API connection issues

Confirm:

- `backend/.env` has `FRONTEND_URL=http://localhost:3000`
- frontend is running on port `3000`
- backend is running on port `5000`

### Build fails inside restricted environments

The frontend uses Vite and `esbuild`, which may fail in heavily sandboxed environments even when the project itself is fine. On a normal local Windows shell, `npm.cmd run build` should be the command to use.

## 12. Recommended first run order

1. Run `.\setup.bat`
2. Open `http://localhost:3000`
3. Log in with `admin` / `Admin@123`
4. Check Dashboard
5. Check Master Import
6. Use the sample Excel file from `sample-data/`
7. Verify API health at `http://localhost:5000/api/health`

## 13. Project map

```text
Archival Management tool/
|-- backend/
|   |-- .env.example
|   |-- archival.db
|   |-- database/
|   |   |-- schema.sql
|   |   `-- seed.js
|   |-- src/
|   |   |-- config/
|   |   |-- controllers/
|   |   |-- middleware/
|   |   |-- routes/
|   |   `-- services/
|   `-- server.js
|-- frontend/
|   |-- src/
|   |-- package.json
|   `-- vite.config.js
|-- sample-data/
|-- README.md
|-- RUN_GUIDE.md
`-- setup.bat
```

## 14. Safe local workflow

For day-to-day local work, use this pattern:

```powershell
# terminal 1
cd backend
node .\server.js
```

```powershell
# terminal 2
cd frontend
npm.cmd run dev
```

Then browse to:

- `http://localhost:3000`

## 15. If you want a clean run later

If you ever want to reset the app locally, back up anything important first, then remove:

- `backend/archival.db`
- `backend/archival.db-shm`
- `backend/archival.db-wal`

After that, rerun:

```powershell
.\setup.bat
```

Only do this if you intentionally want a fresh local database.
