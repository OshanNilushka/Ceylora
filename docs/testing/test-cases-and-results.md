# Ceylora QA Test Cases & Verified Execution Log

**Test Suite:** `backend/tests/api.test.ts` (`npm run test:backend`)  
**Environment:** Node.js v22.17.0 · Express 5 · Prisma 6 · PostgreSQL 18 (`ceylora_db`) · Angular 20  
**Execution Date:** 2026-12-11  
**Automated Summary:** **19 / 19 Passed · 0 Failed · 0 Skipped**

---

## Automated API, RBAC, Integration & Functional Test Cases

| Test ID | Requirement | Test Scenario | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- | :---: |
| **TC-01** | System | `GET /api/v1/health` availability & JSON envelope | `200 OK`, `success: true`, `status: "ok"` | `200 OK`, `status: "ok"` | **PASS** |
| **TC-02** | FR-01, FR-02 | Public destination search (`?q=Ella`) and detail view (`/destinations/:id`) | `200 OK` returning published Ella destination & details | `200 OK`, matched Ella destination and related details | **PASS** |
| **TC-03** | FR-03, FR-14 | Registration rejects weak password and blocks self-registration as `ADMIN` | `400 Bad Request` on both invalid payloads | `400` returned for weak password and `ADMIN` role attempt | **PASS** |
| **TC-04** | FR-03 | Authenticated customer reads (`GET /users/me`) and updates (`PATCH /users/me`) profile | `200 OK` with updated user DTO | `200 OK`, profile read and updated in PostgreSQL | **PASS** |
| **TC-05** | FR-04, FR-05 | Public `GET /hotels` enforces Admin approval gate | Returns only `APPROVED` hotels (hides `PENDING`) | `200 OK`, every returned hotel had `approvalStatus = APPROVED` | **PASS** |
| **TC-06** | FR-04 | Server-side RBAC denies Customer access to `/admin/dashboard` and `/hotels/mine` | `403 Forbidden` on both endpoints | `403` returned on both endpoints | **PASS** |
| **TC-07** | FR-06, FR-10, FR-13 | Ella booking workflow: Customer submits `PENDING` -> Guide blocked `403` -> Owner confirms `CONFIRMED` -> audit history logged | `201 PENDING`, `403` for Guide, `200 CONFIRMED` for Owner, ≥ 2 audit rows | All assertions passed (`booking_status_history` recorded transitions) | **PASS** |
| **TC-08** | FR-07 | Overlapping room reservation for already-confirmed room dates | `409 Conflict` rejecting double booking | `409 Conflict` returned | **PASS** |
| **TC-09** | FR-11 | Customer attempts to submit review for a non-completed booking | `400 Bad Request` enforcing completion eligibility | `400 Bad Request` returned | **PASS** |
| **TC-10** | FR-12 | Admin Destination CRUD lifecycle (`POST` -> `PATCH` archive -> `DELETE`) | `201`, `200 ARCHIVED`, `200 Deleted` | `201`, `200 ARCHIVED`, `200 Deleted` (clean teardown) | **PASS** |
| **TC-11** | FR-11 | Public `GET /reviews` returns approved reviews enriched with `serviceName` & supports `?serviceType` filter | `200 OK`, approved reviews only with resolved names | `200 OK`, verified enriched reviews & `HOTEL` filter | **PASS** |
| **TC-12** | FR-09 | Cumulative tour seat capacity check across confirmed bookings (upfront + competing pending requests) | `409 Conflict` when remaining seats exceeded | `409 Conflict` returned at request time and confirm time | **PASS** |
| **TC-13** | FR-09 | Local guide same-date double-booking prevention (confirm time + request time) | `409 Conflict` on duplicate confirmed guide date | `409 Conflict` returned on both checks | **PASS** |
| **TC-14** | NFR 2.3 | Server-side pagination (`?page=1&limit=2`, `?page=2&limit=2`) on `/destinations` | Exact 2-item slices + accurate `meta` flags | Verified `page`, `limit`, `total`, `hasPrev`, `hasNext` | **PASS** |
| **TC-15** | FR-05, FR-08 | Providers edit own hotel, room, and tour details while unauthorized roles are blocked | `403` for unauthorized edit; `200 OK` for owner/guide | All ownership & update assertions passed | **PASS** |
| **TC-16** | FR-13 | `GET /bookings/:reference/history` RBAC enforcement & chronological status audit trail | `200 OK` for Customer, owning Owner, Admin; `403` for unrelated Guide | Verified chronological `PENDING -> CONFIRMED` timeline & `403` block | **PASS** |
| **TC-17** | Security 3.7 | `POST /uploads/image` (multer) RBAC, MIME filtering, static serving via `/uploads` | `403` for Customer, `400` for `.txt`, `201` + `200` static bytes for valid PNG | Verified upload, byte-exact static serving, RBAC & MIME validation | **PASS** |
| **TC-18** | FR-05 | Hotel Owner creates hotel with custom Sri Lankan city/district + starter room | `201 PENDING` with auto-mapped district coordinates and 1 starter room | Verified hotel + custom destination + room creation & clean teardown | **PASS** |
| **TC-19** | FR-12 | Admin manages Hotel Owners, Customers & Guides (`POST` -> `PATCH` role/status -> `409` delete protection -> `DELETE`) | `201`, `200`, `409` for user with records, `200` safe delete | Verified full Admin User CRUD & relational integrity protection | **PASS** |

---

## Build & Compilation Verification

| Check | Command | Outcome | Notes |
| --- | --- | :---: | --- |
| Backend TypeScript Build | `npm run build:backend` (`tsc`) | **PASS** | Exit code 0, zero TypeScript errors |
| Backend Automated Test Suite | `npm run test:backend` | **PASS** | 19/19 passed against live PostgreSQL `ceylora_db` |
| Frontend Production Build | `npm run build:frontend` (`ng build`) | **PASS** | Exit code 0, zero warnings |
| Frontend Development Build | `ng build --configuration=development` | **PASS** | Verified `fileReplacements` environment switching |

---

## Known Limitations (Initial MVP Release – Section 5.3)
- Online payment card processing is intentionally excluded (`payments` table stores gateway reference placeholders only; raw card details are never collected or stored).
- Live third-party OTA hotel inventory sync and automated airline/railway ticketing are deferred to post-MVP enhancements.
- Manual UAT & cross-browser responsive sign-off should be logged during final project demonstration.
