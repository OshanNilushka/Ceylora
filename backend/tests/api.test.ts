import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

let server: Server;
let baseUrl: string;
let customerToken = '';
let ownerToken = '';
let guideToken = '';
let adminToken = '';

const createdBookingRefs: string[] = [];
const createdDestinationIds: number[] = [];

async function apiRequest(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json()) as {
    success: boolean;
    message: string;
    data?: unknown;
    details?: unknown;
  };
  return { status: res.status, json };
}

before(async () => {
  const app = createApp();
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  // Authenticate all 4 seeded RBAC accounts
  const [cust, owner, guide, admin] = await Promise.all([
    apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'tourist@ceylora.lk', password: 'Tourist123!' },
    }),
    apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'owner@ceylora.lk', password: 'Owner123!' },
    }),
    apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'guide@ceylora.lk', password: 'Guide123!' },
    }),
    apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'admin@ceylora.lk', password: 'Admin123!' },
    }),
  ]);

  customerToken = (cust.json.data as { token: string }).token;
  ownerToken = (owner.json.data as { token: string }).token;
  guideToken = (guide.json.data as { token: string }).token;
  adminToken = (admin.json.data as { token: string }).token;
});

after(async () => {
  // Clean up any records created during automated test run
  if (createdBookingRefs.length > 0) {
    await prisma.bookingStatusHistory.deleteMany({
      where: { bookingReference: { in: createdBookingRefs } },
    });
    await prisma.hotelBooking.deleteMany({
      where: { bookingReference: { in: createdBookingRefs } },
    });
  }

  if (createdDestinationIds.length > 0) {
    await prisma.destination.deleteMany({
      where: { destinationId: { in: createdDestinationIds } },
    });
  }

  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

describe('Ceylora Full-Stack API, RBAC & Booking Workflow Verification', () => {
  it('TC-01: GET /health returns 200 OK with structured API envelope', async () => {
    const { status, json } = await apiRequest('/health');
    assert.equal(status, 200);
    assert.equal(json.success, true);
    assert.equal((json.data as { status: string }).status, 'ok');
  });

  it('TC-02: Public destinations browse, search, and detail view work (FR-01, FR-02)', async () => {
    const listRes = await apiRequest('/destinations?q=Ella');
    assert.equal(listRes.status, 200);
    const list = listRes.json.data as { destinationId: number; name: string }[];
    assert.ok(list.length >= 1, 'Expected at least 1 Ella destination');

    const detailRes = await apiRequest(`/destinations/${list[0].destinationId}`);
    assert.equal(detailRes.status, 200);
    assert.equal((detailRes.json.data as { name: string }).name, list[0].name);
  });

  it('TC-03: Registration rejects invalid payloads and blocks self-assigning ADMIN role (FR-03, FR-14)', async () => {
    const weakPass = await apiRequest('/auth/register', {
      method: 'POST',
      body: { fullName: 'Bad Pass', email: 'bad@example.com', password: '123', role: 'CUSTOMER' },
    });
    assert.equal(weakPass.status, 400);

    const adminAttempt = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Fake Admin',
        email: 'fakeadmin@example.com',
        password: 'Password123',
        role: 'ADMIN',
      },
    });
    assert.equal(adminAttempt.status, 400);
  });

  it('TC-04: Authenticated user can read and update own profile (FR-03)', async () => {
    const profileRes = await apiRequest('/users/me', { token: customerToken });
    assert.equal(profileRes.status, 200);
    const user = (profileRes.json.data as { user: { fullName: string; phone: string | null } }).user;

    const patchRes = await apiRequest('/users/me', {
      method: 'PATCH',
      token: customerToken,
      body: { fullName: user.fullName, phone: user.phone ?? '+49 170 554 9021' },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.json.success, true);
  });

  it('TC-05: Listing approval gate hides PENDING hotels from public search (FR-04, FR-05)', async () => {
    const res = await apiRequest('/hotels');
    assert.equal(res.status, 200);
    const hotels = res.json.data as { name: string; approvalStatus: string }[];
    assert.ok(hotels.length >= 1);
    for (const h of hotels) {
      assert.equal(h.approvalStatus, 'APPROVED');
    }
  });

  it('TC-06: Server-side RBAC blocks Customer from Admin endpoints and Guide from Hotel Owner bookings (FR-04)', async () => {
    const adminAttempt = await apiRequest('/admin/dashboard', { token: customerToken });
    assert.equal(adminAttempt.status, 403);

    const ownerAttempt = await apiRequest('/hotels/mine', { token: customerToken });
    assert.equal(ownerAttempt.status, 403);
  });

  let bookedRef = '';
  let ellaRoomId = 0;

  it('TC-07: Ella hotel booking workflow — Customer requests PENDING, Owner confirms CONFIRMED, audit log saved (FR-06, FR-10, FR-13)', async () => {
    const hotelsRes = await apiRequest('/hotels?q=Ella');
    const hotels = hotelsRes.json.data as { rooms: { roomId: number }[] }[];
    ellaRoomId = hotels[0].rooms[0].roomId;

    const createRes = await apiRequest('/hotel-bookings', {
      method: 'POST',
      token: customerToken,
      body: { roomId: ellaRoomId, checkIn: '2027-06-10', checkOut: '2027-06-13', guests: 2 },
    });
    assert.equal(createRes.status, 201);
    const booking = createRes.json.data as { bookingReference: string; status: string };
    assert.equal(booking.status, 'PENDING');
    bookedRef = booking.bookingReference;
    createdBookingRefs.push(bookedRef);

    // Guide must NOT be allowed to confirm a Hotel Owner's booking
    const guideConfirmAttempt = await apiRequest(`/provider/bookings/${bookedRef}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(guideConfirmAttempt.status, 403);

    // Owning Hotel Owner confirms booking
    const ownerConfirm = await apiRequest(`/provider/bookings/${bookedRef}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(ownerConfirm.status, 200);
    assert.equal((ownerConfirm.json.data as { status: string }).status, 'CONFIRMED');

    // Verify FR-13 audit history recorded PENDING + CONFIRMED transitions
    const history = await prisma.bookingStatusHistory.findMany({
      where: { bookingReference: bookedRef },
    });
    assert.ok(history.length >= 2, 'Expected at least 2 status audit rows');
  });

  it('TC-08: Overlapping room reservation for confirmed dates is rejected with 409 Conflict (FR-07)', async () => {
    const overlapRes = await apiRequest('/hotel-bookings', {
      method: 'POST',
      token: customerToken,
      body: { roomId: ellaRoomId, checkIn: '2027-06-11', checkOut: '2027-06-14', guests: 2 },
    });
    assert.equal(overlapRes.status, 409);
  });

  it('TC-09: Review submission rejects non-completed bookings (FR-11)', async () => {
    const reviewAttempt = await apiRequest('/reviews', {
      method: 'POST',
      token: customerToken,
      body: {
        bookingReference: bookedRef,
        rating: 5,
        comment: 'Attempting to review before stay is completed',
      },
    });
    assert.equal(reviewAttempt.status, 400);
  });

  it('TC-10: Admin Destination CRUD (POST -> PATCH -> DELETE) works end-to-end (FR-12)', async () => {
    const createRes = await apiRequest('/destinations', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'QA Test Horton Plains',
        district: 'Nuwara Eliya',
        category: 'Hill Country',
        description: 'Automated test destination for World End cloud forest plains.',
        imageUrl: '/images/nuwara-eliya-tea.jpg',
        status: 'PUBLISHED',
      },
    });
    assert.equal(createRes.status, 201);
    const destId = (createRes.json.data as { destinationId: number }).destinationId;
    createdDestinationIds.push(destId);

    const patchRes = await apiRequest(`/destinations/${destId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'ARCHIVED' },
    });
    assert.equal(patchRes.status, 200);
    assert.equal((patchRes.json.data as { status: string }).status, 'ARCHIVED');

    const delRes = await apiRequest(`/destinations/${destId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRes.status, 200);
  });
});
