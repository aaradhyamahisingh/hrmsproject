# TalentHub HRMS
## Run
Needs Node 18+ and MongoDB (local or Atlas).

    cd server && npm install && cp .env.example .env   # set MONGO_URI and JWT_SECRET
    npm run seed      # WARNING: drops the database in MONGO_URI
    npm start
    cd ../client && npm install && cp .env.example .env && npm run dev

Open http://localhost:5173. Logins: admin@hrms.com, manager@hrms.com, employee@hrms.com, password `Demo@123`.

## API (Bearer token needed except register/login)
| Method | Path under /api | Access |
|---|---|---|
| POST | /auth/register, /auth/login | public |
| GET | /auth/me, /dashboard | any |
| GET | /employees, /departments, /attendance, /leaves | any (records scoped by role; department list open) |
| POST PUT DELETE | /employees, /departments (/:id) | admin |
| POST | /attendance/checkin, /attendance/checkout, /leaves | own record |
| PUT | /leaves/:id/status | admin, manager (own team) |
| GET | /payroll, /payroll/:id | admin all, others own |
| POST | /payroll | admin |

## ER diagram
```mermaid
erDiagram
  USER ||--o| EMPLOYEE : has
  DEPARTMENT ||--o{ EMPLOYEE : contains
  EMPLOYEE |o--o{ DEPARTMENT : manages
  EMPLOYEE ||--o{ ATTENDANCE : marks
  EMPLOYEE ||--o{ LEAVE : applies
  EMPLOYEE ||--o{ PAYROLL : receives
```
Fields and validation: `server/src/models.js`.

## Deploy
Database: MongoDB Atlas. Backend (e.g. Render): root `server`, build `npm install`, start `npm start`, set MONGO_URI and JWT_SECRET.
Frontend (e.g. Vercel): root `client`, build `npm run build`, output `dist`, set VITE_API_URL to `<backend>/api`, rewrite all paths to /index.html.

## Not yet built
Charts, PDF salary slips, Excel export, notifications (and their collection), document upload, Socket.IO, forgot password,
attendance absent marking and monthly summary totals, department-wise chart. GitHub link, live URL, screenshots and project report are yours to add.
