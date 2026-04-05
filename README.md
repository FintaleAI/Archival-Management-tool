# Archival Management Tool

A production-ready, full-stack web application for department-wise archival of financial and operational records. Built for secure, auditable record archival with role-based access control.

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Prerequisites](#prerequisites)
4. [Quick Start (Windows)](#quick-start-windows)
5. [Manual Setup](#manual-setup)
6. [Project Structure](#project-structure)
7. [User Roles & Access](#user-roles--access)
8. [Test Credentials](#test-credentials)
9. [Excel Import Format](#excel-import-format)
10. [API Overview](#api-overview)
11. [Deployment Notes](#deployment-notes)
12. [Assumptions](#assumptions)

---

## Features

- **Secure Authentication** — JWT-based login with 8-hour session tokens
- **Role-Based Access Control** — 4 role levels with granular permissions
- **Excel Master Import** — Bulk upload financial records from Excel (.xlsx/.xls)
- **Advanced Search** — Filter by Voucher#, GRN#, Invoice#, date, department, FY
- **Archive Workflow** — Verify → Remark → Submit → Immutable Archive Log
- **Duplicate Prevention** — Cannot archive an already-archived record
- **Full Audit Trail** — Every login, search, archive, export logged with IP and timestamp
- **Reports Dashboard** — Monthly summary, pending, remarks, user activity reports
- **Export** — PDF and Excel export of archive log
- **Print Support** — Print-friendly archive log layout
- **Department Management** — Independent per-department workflow
- **Financial Year Handling** — Filter and manage records by financial year

---

## Tech Stack

| Layer       | Technology                              |
|-------------|----------------------------------------|
| Frontend    | React 18 + Vite + Tailwind CSS          |
| Backend     | Node.js + Express.js                    |
| Database    | SQLite (via better-sqlite3)             |
| Auth        | JWT (jsonwebtoken) + bcryptjs           |
| File Upload | Multer                                  |
| Excel Parse | xlsx                                    |
| Excel Export| ExcelJS                                 |
| PDF Export  | PDFKit                                  |
| Icons       | Lucide React                            |
| HTTP Client | Axios                                   |

> **Note:** SQLite is used for easy local setup. The architecture supports migration to PostgreSQL for production cloud deployment with minimal changes.

---

## Prerequisites

Before running, ensure you have installed:

- **Node.js** v18 or higher — https://nodejs.org
- **npm** v9 or higher (comes with Node.js)
- A modern web browser (Chrome, Edge, Firefox)

Verify installation:
```bash
node --version   # Should print v18.x.x or higher
npm --version    # Should print 9.x.x or higher
```

---

## Quick Start (Windows)

1. **Double-click** `setup.bat` in the project root folder.

The script will:
- Check Node.js is installed
- Install all backend dependencies (`npm install`)
- Install all frontend dependencies (`npm install`)
- Copy `.env.example` → `.env` if not already present
- Run database migrations and seed demo data
- Start the backend server (port 5000)
- Start the frontend dev server (port 3000)
- Open your browser to http://localhost:3000

> The first run may take 2–3 minutes while npm downloads packages.

---

## Manual Setup

If you prefer to run steps manually:

### 1. Setup Backend

```bash
cd backend
npm install
copy .env.example .env
node database/seed.js
npm start
```

Backend will run at: http://localhost:5000

### 2. Setup Frontend

Open a **new terminal**:

```bash
cd frontend
npm install
npm run dev
```

Frontend will run at: http://localhost:3000

### 3. Open Browser

Navigate to: **http://localhost:3000**

Login with: `admin` / `Admin@123`

---

## Project Structure

```
archival-management-tool/
│
├── backend/                          # Node.js + Express API
│   ├── server.js                     # App entry point
│   ├── .env.example                  # Environment template
│   ├── archival.db                   # SQLite DB (created on first run)
│   ├── uploads/                      # Uploaded Excel files
│   ├── database/
│   │   ├── schema.sql                # Full database schema
│   │   └── seed.js                   # Demo data seeder
│   └── src/
│       ├── config/
│       │   └── database.js           # DB init + connection + logAudit()
│       ├── middleware/
│       │   ├── auth.js               # JWT authentication middleware
│       │   └── errorHandler.js       # Global error handler
│       ├── routes/                   # Express route definitions
│       │   ├── auth.js
│       │   ├── users.js
│       │   ├── departments.js
│       │   ├── master.js
│       │   ├── archive.js
│       │   ├── reports.js
│       │   └── audit.js
│       ├── controllers/              # Business logic
│       │   ├── auth.controller.js
│       │   ├── users.controller.js
│       │   ├── departments.controller.js
│       │   ├── master.controller.js
│       │   ├── archive.controller.js
│       │   ├── reports.controller.js
│       │   └── audit.controller.js
│       └── services/
│           ├── excel.service.js      # Excel parsing
│           └── pdf.service.js        # PDF generation
│
├── frontend/                         # React + Vite + Tailwind
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── App.jsx                   # Router + protected routes
│       ├── main.jsx                  # React entry
│       ├── index.css                 # Global styles
│       ├── context/
│       │   └── AuthContext.jsx       # Auth state + login/logout
│       ├── services/
│       │   └── api.js                # Axios instance + all API calls
│       ├── components/
│       │   ├── Layout.jsx            # App shell (sidebar + header)
│       │   ├── Sidebar.jsx           # Role-filtered navigation
│       │   ├── Header.jsx            # Top bar with user info
│       │   ├── Modal.jsx             # Reusable modal
│       │   └── LoadingSpinner.jsx
│       └── pages/
│           ├── Login.jsx             # Login page
│           ├── Dashboard.jsx         # Stats + recent activity
│           ├── MasterImport.jsx      # Excel upload
│           ├── SearchArchive.jsx     # Search + archive workflow
│           ├── ArchiveLog.jsx        # Immutable archive viewer
│           ├── AuditLog.jsx          # Full audit trail
│           ├── Reports.jsx           # Reports dashboard
│           ├── UserManagement.jsx    # CRUD users
│           └── DepartmentManagement.jsx
│
├── sample-data/
│   ├── sample_master.xlsx            # Sample Excel template
│   └── README_sample_format.txt      # Column format guide
│
├── setup.bat                         # One-click Windows setup + launch
└── README.md                         # This file
```

---

## User Roles & Access

| Feature                  | Super Admin | Controller Admin | Archival User | HOD Viewer |
|--------------------------|:-----------:|:----------------:|:-------------:|:----------:|
| Login                    | ✅          | ✅               | ✅            | ✅         |
| Dashboard                | ✅          | ✅               | ✅            | ✅         |
| Master Import            | ✅          | ✅               | ❌            | ❌         |
| Search Records           | ✅          | ✅               | ✅            | ❌         |
| Archive Records          | ✅          | ✅               | ✅            | ❌         |
| Flag for Review          | ✅          | ✅               | ✅            | ❌         |
| View Archive Log         | ✅          | ✅               | ✅            | ✅         |
| Export Archive Log       | ✅          | ✅               | ❌            | ✅ (view)  |
| View Audit Log           | ✅          | ✅               | ❌            | ❌         |
| Reports Dashboard        | ✅          | ✅               | ❌            | ❌         |
| User Management          | ✅          | ❌               | ❌            | ❌         |
| Department Management    | ✅          | ❌               | ❌            | ❌         |

**Department Scope:**
- Super Admin: Access to ALL departments
- Controller Admin / Archival User / HOD Viewer: Access to their assigned department only

---

## Test Credentials

| Role             | Username       | Password   |
|------------------|----------------|------------|
| Super Admin      | `admin`        | `Admin@123`|
| Controller Admin | `finance_ctrl` | `Test@1234`|
| Controller Admin | `hr_ctrl`      | `Test@1234`|
| Archival User    | `john_arch`    | `Test@1234`|
| Archival User    | `jane_arch`    | `Test@1234`|
| Archival User    | `proc_arch`    | `Test@1234`|
| HOD Viewer       | `hod_finance`  | `Test@1234`|

---

## Excel Import Format

The system accepts `.xlsx` or `.xls` files with headers in the **first row**.

| Column          | Aliases                                      | Required |
|-----------------|----------------------------------------------|----------|
| Voucher Number  | Voucher No, Voucher#, Vch No                | *        |
| GRN Number      | GRN No, GRN#                                | *        |
| Invoice Number  | Invoice No, Invoice#, Inv No                | *        |
| Vendor Name     | Vendor, Party Name, Supplier                | No       |
| Amount          | Value, Total Amount, Net Amount             | No       |
| Transaction Date| Date, Doc Date, Voucher Date                | No       |
| Description     | Narration, Particulars                      | No       |
| Document Type   | Doc Type, Type, Voucher Type                | No       |
| Cost Center     | Cost Centre, CC                             | No       |
| GL Account      | GL Code, Account Code, Ledger Code          | No       |

*At least one identifier (Voucher, GRN, or Invoice Number) must be present per row.

**See** `sample-data/sample_master.xlsx` for a ready-to-use template.

---

## API Overview

Base URL: `http://localhost:5000/api`

| Method | Endpoint                  | Description               |
|--------|---------------------------|---------------------------|
| POST   | /auth/login               | Login                     |
| POST   | /auth/logout              | Logout                    |
| GET    | /auth/me                  | Current user info         |
| GET    | /users                    | List users                |
| POST   | /users                    | Create user               |
| PUT    | /users/:id                | Update user               |
| GET    | /departments              | List departments          |
| POST   | /departments              | Create department         |
| POST   | /master/upload            | Upload Excel master       |
| GET    | /master/search            | Search records            |
| GET    | /master/batches           | List upload batches       |
| POST   | /archive/submit           | Submit archive            |
| GET    | /archive/log              | Get archive log           |
| POST   | /archive/flag-review      | Flag for review           |
| GET    | /reports/monthly          | Monthly report            |
| GET    | /reports/pending          | Pending report            |
| GET    | /reports/export/excel     | Export Excel              |
| GET    | /reports/export/pdf       | Export PDF                |
| GET    | /audit                    | Audit log                 |

All endpoints (except /auth/login) require `Authorization: Bearer <token>` header.

---

## Deployment Notes

### Local Development (current setup)
- SQLite database stored at `backend/archival.db`
- Both servers run locally on ports 3000 and 5000

### Production Cloud Deployment
1. Build frontend: `cd frontend && npm run build` → outputs to `frontend/dist/`
2. Serve frontend from backend or a CDN (Nginx, S3)
3. Replace SQLite with PostgreSQL: update `database.js` connection
4. Set `NODE_ENV=production` and use a proper `JWT_SECRET`
5. Use a process manager like PM2 for the backend
6. Configure reverse proxy (Nginx) for SSL termination

---

## Assumptions

1. **SQLite** is used for simplicity of local setup. Production deployments should use PostgreSQL.
2. **Financial Year** format is `YYYY-YY` (e.g., `2024-25`). The system accepts any string.
3. **Archive Log is immutable** — no API endpoint allows updating or deleting archive entries.
4. **Audit Log is append-only** — no delete or update endpoints exist.
5. **Department assignment** is mandatory for all non-super-admin users.
6. **Email sharing** is implemented as a "ready for email" export (PDF/Excel download). Actual SMTP sending can be added with Nodemailer.
7. **Voucher download** for HOD viewers displays the archive log record details; actual physical document storage can be added as a future enhancement.
8. JWT tokens are stored in `localStorage`. For higher security, use `httpOnly` cookies in production.

---

## Support

For issues or questions, check:
- Logs in terminal where backend is running
- Browser DevTools console for frontend errors
- `backend/archival.db` (open with DB Browser for SQLite to inspect data)
