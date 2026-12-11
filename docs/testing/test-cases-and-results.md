# Ceylora QA Test Cases & Verified Execution Log

**Test Suite:** `backend/tests/api.test.ts` (`npm run test:backend`)  
**Environment:** Node.js v22.17.0 · Express 5 · Prisma 6 · PostgreSQL 18 (`ceylora_db`) · Angular 20  
**Execution Date:** 2026-12-02  
**Automated Summary:** **10 / 10 Passed · 0 Failed · 0 Skipped** (Total suite runtime: 6.49 s)

---

## Automated API, RBAC, Integration & Functional Test Cases

| Test ID | Requirement | Test Scenario | Expected Result | Actual Result | Duration | Status |
| --- | --- | --- | --- | --- | ---: | :---: |
| **TC-01** | System | `GET /api/v1/health` availability & JSON envelope | `200 OK`, `success: true`, `status: "ok"` | `200 OK`, `status: "ok"` | 42 ms | **PASS** |
| **TC-02** | FR-01, FR-02 | Public destination search (`?q=Ella`) and detail view (`/destinations/:id`) | `200 OK` returning published Ella destination & details | `200 OK`, matched Ella destination and related details | 194 ms | **PASS** |
| **TC-03** | FR-03, FR-14 | Registration rejects weak password and blocks self-registration as `ADMIN` | `400 Bad Request` on both invalid payloads | `400` returned for weak password and `ADMIN` role attempt | 46 ms | **PASS** |
| **TC-04** | FR-03 | Authenticated customer reads (`GET /users/me`) and updates (`PATCH /users/me`) profile | `200 OK` with updated user DTO | `200 OK`, profile read and updated in PostgreSQL | 301 ms | **PASS** |
| **TC-05** | FR-04, FR-05 | Public `GET /hotels` enforces Admin approval gate | Returns only `APPROVED` hotels (hides `PENDING`) | `200 OK`, every returned hotel had `approvalStatus = APPROVED` | 45 ms | **PASS** |
| **TC-06** | FR-04 | Server-side RBAC denies Customer access to `/admin/dashboard` and `/hotels/mine` | `403 Forbidden` on both endpoints | `403` returned on both endpoints | 20 ms | **PASS** |
| **TC-07** | FR-06, FR-10, FR-13 | Ella booking workflow: Customer submits `PENDING` -> Guide blocked `403` -> Owner confirms `CONFIRMED` -> audit history logged | `201 PENDING`, `403` for Guide, `200 CONFIRMED` for Owner, ≥ 2 audit rows | All assertions passed (`booking_status_history` recorded transitions) | 295 ms | **PASS** |
| **TC-08** | FR-07 | Overlapping room reservation for already-confirmed room dates | `409 Conflict` rejecting double booking | `409 Conflict` returned | 22 ms | **PASS** |
| **TC-09** | FR-11 | Customer attempts to submit review for a non-completed booking | `400 Bad Request` enforcing completion eligibility | `400 Bad Request` returned | 41 ms | **PASS** |
| **TC-10** | FR-12 | Admin Destination CRUD lifecycle (`POST` -> `PATCH` archive -> `DELETE`) | `201`, `200 ARCHIVED`, `200 Deleted` | `201`, `200 ARCHIVED`, `200 Deleted` (clean teardown) | 121 ms | **PASS** |

---

## Build & Compilation Verification

| Check | Command | Outcome | Notes |
| --- | --- | :---: | --- |
| Backend TypeScript Build | `npm run build:backend` (`tsc`) | **PASS** | Exit code 0, zero TypeScript errors |
| Backend Automated Test Suite | `npm run test:backend` | **PASS** | 10/10 passed against live PostgreSQL `ceylora_db` |
| Frontend Production Build | `npm run build:frontend` (`ng build`) | **PASS** | Exit code 0, lazy-loaded route chunks generated cleanly |

---

## Known Limitations (Initial MVP Release – Section 5.3)
- Online payment card processing is intentionally excluded (`payments` table stores gateway reference placeholders only; raw card details are never collected or stored).
- Live third-party OTA hotel inventory sync, automated airline/railway ticketing, and interactive map tiles are deferred to post-MVP enhancements.
- Manual UAT & cross-browser responsive sign-off should be logged by the student during final project demonstration.
