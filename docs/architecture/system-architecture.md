# Ceylora System Architecture & Deployment Guide

## 1. Three-Layer System Architecture

Ceylora follows a clean three-layer full-stack architecture separating presentation, application business logic, and relational data persistence.

```mermaid
flowchart LR
    Browser["User / Browser (Desktop & Mobile)"] --> Angular["Presentation Layer\nAngular 20 + TypeScript + SCSS\n(Public Pages, Route Guards, Role Dashboards)"]
    Angular -->|"REST / JSON over HTTP\nBearer JWT Auth"| Express["Application Layer\nNode.js + Express 5 + TypeScript\n(Helmet, CORS, Rate Limit, Zod, RBAC Middleware)"]
    Express -->|"Prisma Client\nParameterised Queries & Transactions"| Postgres[("Data Layer\nPostgreSQL 18\n15 Relational Tables")]
```

---

## 2. Role-Based Access Control (RBAC) Matrix

All protected operations are verified server-side via JWT authentication (`authenticate`), role middleware (`authorizeRoles`), and record-level ownership queries.

| Capability | Visitor | Customer | Hotel Owner | Local Guide | Admin |
| --- | :---: | :---: | :---: | :---: | :---: |
| Browse published destinations & approved listings | Yes | Yes | Yes | Yes | Yes |
| Edit own profile & change password | No | Yes | Yes | Yes | Yes |
| Submit hotel / tour / guide bookings | No | Yes | No | No | Yes |
| View & cancel own bookings | No | Yes | No | No | Yes |
| Submit review (completed booking only) | No | Yes | No | No | No |
| Create & manage own hotels & rooms | No | No | Yes | No | Yes |
| Create & manage own guide profile & tours | No | No | No | Yes | Yes |
| Confirm / reject received bookings | No | No | Own hotels | Own tours/profile | Yes |
| Approve / reject provider listings | No | No | No | No | Yes |
| Manage users, destinations & moderate reviews | No | No | No | No | Yes |

---

## 3. Security Controls Implemented (Section 3.7)

- **Password Hashing:** `bcryptjs` with 10 salt rounds; `passwordHash` is never returned in API responses.
- **Role & Ownership Enforcement:** Express routes verify both `req.user.role` and database record ownership (`ownerUserId`, `guide.userId`, or `customerId`).
- **Admin Isolation:** Public registration (`POST /api/v1/auth/register`) restricts `role` via Zod enum to `CUSTOMER | HOTEL_OWNER | GUIDE`; Admin accounts are provisioned securely via seed/admin workflows.
- **Transactional Conflict Prevention:** Hotel room booking confirmations run inside `prisma.$transaction` to prevent overlapping `CONFIRMED` reservations (`checkIn < targetCheckOut AND checkOut > targetCheckIn`).
- **Rate Limiting & Validation:** `express-rate-limit` guards authentication routes; `zod` validates all write payloads; `helmet` sets HTTP security headers; secrets stay in gitignored `backend/.env`.

---

## 4. Local Setup & Deployment Checklist

1. **Database:** Create PostgreSQL database `ceylora_db`.
2. **Environment:** Copy `backend/.env.example` → `backend/.env` and configure `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, and `PORT`.
3. **Dependencies & Schema:**
   ```bash
   npm run install:all
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```
4. **Development Servers:**
   ```bash
   npm run dev:backend   # http://localhost:5000/api/v1
   npm run dev:frontend  # http://localhost:4200
   ```
5. **Production Build & Automated Verification:**
   ```bash
   npm run build:backend
   npm run build:frontend
   npm --prefix backend test
   ```
