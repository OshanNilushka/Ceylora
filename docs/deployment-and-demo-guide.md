# Ceylora Deployment & Live Demonstration Guide

## 1. Quick Start (Local Demonstration)

### Prerequisites
- Node.js v20+ / v22+
- PostgreSQL 16+ / 18 (with database `ceylora_db` created)

### Setup & Seed
```powershell
npm run install:all
# Copy backend/.env.example -> backend/.env and fill DATABASE_URL & JWT_SECRET
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### Run Both Applications
Open two terminals in the `Ceylora` root directory:
```powershell
# Terminal 1 – Express REST API (http://localhost:5000/api/v1)
npm run dev:backend

# Terminal 2 – Angular Frontend (http://localhost:4200)
npm run dev:frontend
```

### Run Automated Verification Suite
```powershell
npm run test:backend
npm run build:backend
npm run build:frontend
```

---

## 2. Seeded Demonstration Accounts

| Role | Email | Password | Landing Route |
| --- | --- | --- | --- |
| **Tourist / Customer** | `tourist@ceylora.lk` | `Tourist123!` | `/dashboard/customer` |
| **Hotel Owner** | `owner@ceylora.lk` | `Owner123!` | `/dashboard/hotel-owner` |
| **Local Tour Guide** | `guide@ceylora.lk` | `Guide123!` | `/dashboard/guide` |
| **Administrator** | `admin@ceylora.lk` | `Admin123!` | `/dashboard/admin` |

---

## 3. Recommended Live Demo Script (5 Minutes)

1. **Public Discovery (Visitor):**
   - Open `http://localhost:4200`, type `Ella` or click quick chips in the frosted-glass tour finder, click a tour card to open the live Quote Estimator modal, and toggle `LKR / USD`.
   - Open `/destinations`, click **Ella Nine Arches Bridge** to view `/destinations/2` with approved Ella hotels and tours.
2. **Customer Booking Request (`tourist@ceylora.lk`):**
   - Sign in at `/auth/login`, open `/hotels`, search `Ella`, select **Deluxe Tea Valley Villa**, pick dates, and submit a booking request (`PENDING`).
   - Open `/dashboard/customer` to show the newly created `PENDING` booking, submit a review on the completed tour booking (`CEY-TUR-DEMO02`), and visit `/dashboard/profile` to customize cover themes & update contact details.
3. **Hotel Owner Confirmation & Conflict Guard (`owner@ceylora.lk`):**
   - Sign in as Hotel Owner -> open `/dashboard/hotel-owner` -> click **Confirm** on the Ella booking request (status updates to `CONFIRMED` and logs to `booking_status_history`).
   - Optionally demonstrate **+ New Hotel** (starts as `PENDING` approval and does NOT appear on public `/hotels` until Admin approves).
4. **Local Tour Guide Studio (`guide@ceylora.lk`):**
   - Sign in as Local Guide -> view own tour packages, incoming requests, and public guide profile summary.
5. **Administrator Command Centre (`admin@ceylora.lk`):**
   - Sign in as Admin -> approve pending listings (`Palm Cove Ocean Retreat`, `Yala Golden Hour Wildlife Safari TOUR`), moderate customer reviews, manage users, and publish a new destination live!
