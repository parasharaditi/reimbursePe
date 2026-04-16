# ReimbursePe — Employee Reimbursement Portal

A production-grade MERN application for employee reimbursement claims with a
two-stage approval workflow (Manager → Finance), Redis caching, GridFS file
storage, and JWT-based authentication.

---

## Quick Start

### Prerequisites
- Docker + Docker Compose **or** Node 20 + MongoDB 7 + Redis 7

### With Docker Compose

```bash
# 1. Copy and configure environment
cp .env.example .env

# 2. Start all services
docker compose up --build

# 3. Seed the database (in a new terminal)
docker compose exec backend npm run seed
```

Frontend: http://localhost:5173
Backend API: http://localhost:5000

### Local Development (no Docker)

```bash
# Backend
cd backend
cp ../.env.example ../.env   # edit MONGODB_URI / REDIS_URL to point to local instances
npm install
npm run seed          # seed sample data
npm run dev           # starts on port 5000

# Frontend
cd frontend
npm install
npm run dev           # starts on port 5173 with Vite proxy
```

---

## Demo Credentials

All passwords: `Password@123`

| Role     | Email                    |
|----------|--------------------------|
| Finance  | finance@reimburse.pe     |
| Manager  | manager1@reimburse.pe    |
| Manager  | manager2@reimburse.pe    |
| Employee | emp1@reimburse.pe        |
| Employee | emp2@reimburse.pe        |
| Employee | emp3@reimburse.pe        |
| Employee | emp4@reimburse.pe        |

---

## Tech Stack

| Layer       | Technology                                                    |
|-------------|---------------------------------------------------------------|
| Runtime     | Node.js 20, Express 4                                         |
| Database    | MongoDB 7 + Mongoose ODM                                      |
| Cache       | Redis 7 + ioredis (cache-aside, session, rate-limiting)       |
| Auth        | JWT (access 15 m + refresh 7 d via httpOnly cookie)           |
| Files       | Multer → GridFS (PDF/JPEG/PNG, 5 MB max)                      |
| Logging     | Winston (structured JSON in prod, coloured in dev)            |
| Emails      | Nodemailer (SMTP)                                             |
| Validation  | Zod (server + client)                                         |
| Frontend    | React 18 + Vite + Tailwind CSS                                |
| State       | Zustand (auth) + TanStack Query (server state)                |
| Forms       | React Hook Form + Zod resolver                                |
| Charts      | Recharts                                                      |

---

## Claim Types

| Type | Max / FY      | Key Rules                                           |
|------|---------------|-----------------------------------------------------|
| LTA  | ₹1,50,000     | Max 2 claims/FY; travel dates must be in the past   |
| SDA  | ₹50,000       | Certificate upload required before submit            |
| IA   | ₹75,000       | Invoice required; 1 active claim per category/FY     |

---

## Approval State Machine

```
DRAFT → SUBMITTED → MANAGER_APPROVED → FINANCE_APPROVED (settled)
                  ↘ MANAGER_REJECTED
                                      ↘ FINANCE_REJECTED
(DRAFT|SUBMITTED) → WITHDRAWN (employee only)
```

Every transition is atomically persisted in `AuditLog` using MongoDB
sessions/transactions. Status updates in MongoDB use an optimistic
`{ status: expectedCurrentStatus }` guard to prevent race conditions (HTTP 409
on conflict).

---

## Redis Cache Keys

| Key                                   | TTL      | Purpose                         |
|---------------------------------------|----------|---------------------------------|
| `session:{userId}`                    | 15 min   | Refresh token store             |
| `claim:status:{id}`                   | 5 min    | Single claim with audit trail   |
| `dashboard:employee:{userId}`         | 2 min    | Employee stat cards             |
| `dashboard:manager:{managerId}`       | 2 min    | Manager pending count           |
| `dashboard:finance`                   | 2 min    | Finance queue count             |
| `annualLimit:{type}:{userId}:{year}`  | 24 hr    | Cumulative amount for FY check  |
| `ratelimit:submit:{userId}`           | 1 min    | Max 5 submissions per minute    |

---

## API Reference

```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout

GET    /api/dashboard

POST   /api/claims
PATCH  /api/claims/:id
GET    /api/claims
GET    /api/claims/:id
POST   /api/claims/:id/submit
POST   /api/claims/:id/withdraw
POST   /api/claims/:id/attachments
DELETE /api/claims/:id/attachments/:fileId
GET    /api/attachments/:fileId

GET    /api/manager/claims
POST   /api/manager/claims/:id/approve
POST   /api/manager/claims/:id/reject

GET    /api/finance/claims
POST   /api/finance/claims/:id/approve
POST   /api/finance/claims/:id/reject
GET    /api/finance/reports
GET    /api/finance/export
```

---

## Project Structure

```
reimbursePe/
├── backend/
│   ├── src/
│   │   ├── config/        db.js  redis.js  constants.js
│   │   ├── models/        User  Reimbursement  AuditLog  DisbursementRecord
│   │   ├── services/      ReimbursementService  ApprovalService
│   │   │                  CacheService  NotificationService  FileService
│   │   ├── controllers/   auth  claim  manager  finance  dashboard
│   │   ├── routes/        auth  claim  manager  finance
│   │   ├── middleware/    authenticate  authorize  rateLimiter
│   │   │                  validate  asyncHandler  errorHandler
│   │   └── utils/         financialYear  logger
│   └── seeds/seed.js
│
├── frontend/
│   └── src/
│       ├── api/            axiosInstance  auth  claims  manager  finance
│       ├── store/          authStore (Zustand)
│       ├── hooks/          useAuth  useClaims  useNotifications
│       ├── components/     Layout  ClaimForm  FileUpload
│       │                   StatusBadge  AuditTimeline  Charts
│       └── pages/          Auth  Employee  Manager  Finance
│
├── docker-compose.yml
└── .env.example
```
