# Ceylora

**A Full-Stack Sri Lankan Travel and Tourism Booking Platform**  
*Explore Sri Lanka. Experience More.*

---

## Tech Stack

- **Frontend:** Angular 20, TypeScript, HTML5, SCSS (Standalone Components & Signals)
- **Backend:** Node.js, Express 5, TypeScript, Zod, bcryptjs, JWT, Helmet, Rate Limiter
- **Database & ORM:** PostgreSQL 18, Prisma ORM (15 relational tables + audit history)
- **QA & Tooling:** `node:test` automated API/RBAC suite, Postman Collection v1, PgAdmin 4

---

## Project Structure

```text
Ceylora/
├── frontend/                   # Angular 20 + TypeScript + SCSS web application
│   ├── public/images/          # 13 original high-resolution Sri Lankan travel photos
│   └── src/app/
│       ├── core/               # Auth, RBAC guards, JWT interceptor, API service, models
│       ├── shared/             # Floating editorial navbar, 4-col footer, status badges
│       ├── layouts/            # Public website layout & role-specific dashboard sidebar
│       └── features/           # Home, Destinations (+ :id detail), Hotels, Tours, Guides, About, Auth, Dashboards & Profile
├── backend/                    # Node.js + Express 5 + TypeScript REST API (/api/v1)
│   ├── prisma/                 # 15-table PostgreSQL schema (schema.prisma) & RBAC seed (seed.ts)
│   ├── src/
│   │   ├── config/             # Environment config & Prisma client
│   │   ├── middleware/         # JWT auth, RBAC role guards, Zod validation, rate limit, errors
│   │   ├── modules/            # auth, users, destinations, hotels, rooms, tours, guides, bookings, reviews, wishlists, admin
│   │   ├── routes/             # /api/v1 router registry
│   │   └── utils/              # Standard JSON responses, AppError, booking reference generator
│   └── tests/api.test.ts       # Automated API, RBAC & double-booking conflict test suite
├── docs/
│   ├── architecture/           # System architecture, RBAC matrix & security overview
│   ├── diagrams/               # 15-table Mermaid ER diagram & Ella booking sequence diagram
│   ├── wireframes/             # UI sitemap, design tokens & responsive layout spec
│   ├── testing/                # Verified QA test case matrix & execution results
│   └── deployment-and-demo-guide.md
└── postman/
    └── ceylora-api-v1.postman_collection.json
```

---

## Quick Start

### 1. Configure Environment & Database
Create PostgreSQL database `ceylora_db`, copy `backend/.env.example` to `backend/.env`, and set `DATABASE_URL` and `JWT_SECRET`.

```powershell
npm run install:all
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 2. Run Development Servers
```powershell
# Terminal 1 – Express API (http://localhost:5000/api/v1/health)
npm run dev:backend

# Terminal 2 – Angular Frontend (http://localhost:4200)
npm run dev:frontend
```

### 3. Build & Automated Tests
```powershell
npm run build:backend
npm run test:backend
npm run build:frontend
```

---

## Seeded Demo Accounts

| Role | Email | Password | Dashboard |
| --- | --- | --- | --- |
| **Tourist / Customer** | `tourist@ceylora.lk` | `Tourist123!` | `/dashboard/customer` |
| **Hotel Owner** | `owner@ceylora.lk` | `Owner123!` | `/dashboard/hotel-owner` |
| **Local Tour Guide** | `guide@ceylora.lk` | `Guide123!` | `/dashboard/guide` |
| **Administrator** | `admin@ceylora.lk` | `Admin123!` | `/dashboard/admin` |

---

## Documentation Index
- [System Architecture & Security](docs/architecture/system-architecture.md)
- [Relational ER & Booking Sequence Diagrams](docs/diagrams/er-diagram.md)
- [UI Sitemap & Wireframe Spec](docs/wireframes/ui-sitemap-and-wireframes.md)
- [QA Test Cases & Verified Results](docs/testing/test-cases-and-results.md)
- [Deployment & Live Demo Guide](docs/deployment-and-demo-guide.md)
- [Postman Collection (API v1)](postman/ceylora-api-v1.postman_collection.json)
