import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { UPLOADS_DIR } from '../src/modules/uploads/uploads.routes.js';

let server: Server;
let baseUrl: string;
let customerToken = '';
let ownerToken = '';
let guideToken = '';
let adminToken = '';

const createdBookingRefs: string[] = [];
const createdTourBookingRefs: string[] = [];
const createdGuideBookingRefs: string[] = [];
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
    meta?: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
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
  const allRefs = [...createdBookingRefs, ...createdTourBookingRefs, ...createdGuideBookingRefs];
  if (allRefs.length > 0) {
    await prisma.bookingStatusHistory.deleteMany({
      where: { bookingReference: { in: allRefs } },
    });
  }
  if (createdBookingRefs.length > 0) {
    await prisma.hotelBooking.deleteMany({
      where: { bookingReference: { in: createdBookingRefs } },
    });
  }
  if (createdTourBookingRefs.length > 0) {
    await prisma.tourBooking.deleteMany({
      where: { bookingReference: { in: createdTourBookingRefs } },
    });
  }
  if (createdGuideBookingRefs.length > 0) {
    await prisma.guideBooking.deleteMany({
      where: { bookingReference: { in: createdGuideBookingRefs } },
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

  it('TC-11: Public GET /reviews returns approved reviews enriched with serviceName and supports serviceType filter (FR-11)', async () => {
    const allRes = await apiRequest('/reviews');
    assert.equal(allRes.status, 200);
    const reviews = allRes.json.data as {
      serviceType: string;
      serviceName: string;
      authorName: string;
      rating: number;
    }[];
    assert.ok(reviews.length >= 1, 'Expected at least 1 approved seeded review');
    assert.ok(reviews[0].serviceName.length > 0);
    assert.ok(reviews[0].authorName.length > 0);

    const hotelOnly = await apiRequest('/reviews?serviceType=HOTEL');
    assert.equal(hotelOnly.status, 200);
    const hotelRevs = hotelOnly.json.data as { serviceType: string }[];
    assert.ok(hotelRevs.length >= 1);
    for (const r of hotelRevs) {
      assert.equal(r.serviceType, 'HOTEL');
    }
  });

  it('TC-12: Tour bookings enforce cumulative seat capacity across confirmed bookings on the same date (409 Conflict)', async () => {
    const toursRes = await apiRequest('/tours');
    assert.equal(toursRes.status, 200);
    const tours = toursRes.json.data as { tourId: number; capacity: number }[];
    const targetTour = tours.find((t) => t.capacity >= 4) ?? tours[0];
    const firstBatch = targetTour.capacity - 2;

    // 1. Book firstBatch seats & confirm
    const b1 = await apiRequest('/tour-bookings', {
      method: 'POST',
      token: customerToken,
      body: { tourId: targetTour.tourId, tourDate: '2027-07-15', guestCount: firstBatch },
    });
    assert.equal(b1.status, 201);
    const ref1 = (b1.json.data as { bookingReference: string }).bookingReference;
    createdTourBookingRefs.push(ref1);

    const c1 = await apiRequest(`/provider/bookings/${ref1}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(c1.status, 200);

    // 2. Requesting 3 more seats exceeds remaining 2 seats -> 409 Conflict
    const overflow = await apiRequest('/tour-bookings', {
      method: 'POST',
      token: customerToken,
      body: { tourId: targetTour.tourId, tourDate: '2027-07-15', guestCount: 3 },
    });
    assert.equal(overflow.status, 409);

    // 3. Two competing PENDING requests of 2 seats each: first confirms, second fails transactionally with 409
    const b2 = await apiRequest('/tour-bookings', {
      method: 'POST',
      token: customerToken,
      body: { tourId: targetTour.tourId, tourDate: '2027-07-15', guestCount: 2 },
    });
    const b3 = await apiRequest('/tour-bookings', {
      method: 'POST',
      token: customerToken,
      body: { tourId: targetTour.tourId, tourDate: '2027-07-15', guestCount: 2 },
    });
    assert.equal(b2.status, 201);
    assert.equal(b3.status, 201);
    const ref2 = (b2.json.data as { bookingReference: string }).bookingReference;
    const ref3 = (b3.json.data as { bookingReference: string }).bookingReference;
    createdTourBookingRefs.push(ref2, ref3);

    const c2 = await apiRequest(`/provider/bookings/${ref2}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(c2.status, 200);

    const c3 = await apiRequest(`/provider/bookings/${ref3}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(c3.status, 409);
  });

  it('TC-13: Local Guide bookings prevent same-date double booking at request time and confirm time (409 Conflict)', async () => {
    const guidesRes = await apiRequest('/guides');
    assert.equal(guidesRes.status, 200);
    const guides = guidesRes.json.data as { guideId: number }[];
    const guideId = guides[0].guideId;

    // Create two competing PENDING guide requests on the same date
    const g1 = await apiRequest('/guide-bookings', {
      method: 'POST',
      token: customerToken,
      body: { guideId, bookingDate: '2027-07-21', guestCount: 2 },
    });
    const g2 = await apiRequest('/guide-bookings', {
      method: 'POST',
      token: customerToken,
      body: { guideId, bookingDate: '2027-07-21', guestCount: 3 },
    });
    assert.equal(g1.status, 201);
    assert.equal(g2.status, 201);
    const ref1 = (g1.json.data as { bookingReference: string }).bookingReference;
    const ref2 = (g2.json.data as { bookingReference: string }).bookingReference;
    createdGuideBookingRefs.push(ref1, ref2);

    // Confirm first booking -> 200 OK
    const conf1 = await apiRequest(`/provider/bookings/${ref1}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(conf1.status, 200);

    // Attempting to confirm second booking on same date -> 409 Conflict
    const conf2 = await apiRequest(`/provider/bookings/${ref2}`, {
      method: 'PATCH',
      token: guideToken,
      body: { status: 'CONFIRMED' },
    });
    assert.equal(conf2.status, 409);

    // New customer request on that already-confirmed date -> 409 Conflict upfront
    const g3 = await apiRequest('/guide-bookings', {
      method: 'POST',
      token: customerToken,
      body: { guideId, bookingDate: '2027-07-21', guestCount: 1 },
    });
    assert.equal(g3.status, 409);
  });

  it('TC-14: Server-side pagination (?page & ?limit) returns sliced results and accurate meta on destinations (Section 2.3)', async () => {
    const p1 = await apiRequest('/destinations?page=1&limit=2');
    assert.equal(p1.status, 200);
    assert.equal((p1.json.data as unknown[]).length, 2);
    assert.equal(p1.json.meta?.page, 1);
    assert.equal(p1.json.meta?.limit, 2);
    assert.equal(p1.json.meta?.hasPrev, false);
    assert.equal(p1.json.meta?.hasNext, true);
    assert.ok((p1.json.meta?.total ?? 0) >= 5);

    const p2 = await apiRequest('/destinations?page=2&limit=2');
    assert.equal(p2.status, 200);
    assert.equal((p2.json.data as unknown[]).length, 2);
    assert.equal(p2.json.meta?.page, 2);
    assert.equal(p2.json.meta?.hasPrev, true);
  });

  it('TC-15: Providers can edit own hotel, room, and tour details while unauthorized roles are blocked (FR-05, FR-08)', async () => {
    const mineHotels = await apiRequest('/hotels/mine', { token: ownerToken });
    const hotel = (mineHotels.json.data as { hotelId: number; name: string; rooms: { roomId: number; pricePerNight: string }[] }[])[0];
    const room = hotel.rooms[0];

    // Guide attempting to edit hotel -> 403
    const forbiddenHotel = await apiRequest(`/hotels/${hotel.hotelId}`, {
      method: 'PATCH',
      token: guideToken,
      body: { name: 'Hijacked Hotel' },
    });
    assert.equal(forbiddenHotel.status, 403);

    // Owner updates own hotel & room cleanly
    const updHotel = await apiRequest(`/hotels/${hotel.hotelId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { name: hotel.name },
    });
    assert.equal(updHotel.status, 200);

    const updRoom = await apiRequest(`/rooms/${room.roomId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { pricePerNight: Number(room.pricePerNight) },
    });
    assert.equal(updRoom.status, 200);

    // Guide updates own tour package
    const mineTours = await apiRequest('/tours/mine', { token: guideToken });
    const tour = (mineTours.json.data as { tourId: number; title: string }[])[0];
    const updTour = await apiRequest(`/tours/${tour.tourId}`, {
      method: 'PATCH',
      token: guideToken,
      body: { title: tour.title },
    });
    assert.equal(updTour.status, 200);
  });

  it('TC-16: GET /bookings/:reference/history enforces RBAC and returns chronological audit trail (FR-13)', async () => {
    // Customer, owning Hotel Owner, and Admin can read history of bookedRef
    const custHist = await apiRequest(`/bookings/${bookedRef}/history`, { token: customerToken });
    assert.equal(custHist.status, 200);
    const entries = custHist.json.data as { newStatus: string; changedAt: string }[];
    assert.ok(entries.length >= 2);
    assert.equal(entries[0].newStatus, 'PENDING');
    assert.equal(entries[1].newStatus, 'CONFIRMED');

    const ownerHist = await apiRequest(`/bookings/${bookedRef}/history`, { token: ownerToken });
    assert.equal(ownerHist.status, 200);

    const adminHist = await apiRequest(`/bookings/${bookedRef}/history`, { token: adminToken });
    assert.equal(adminHist.status, 200);

    // Unrelated Guide must be blocked with 403 Forbidden
    const guideHist = await apiRequest(`/bookings/${bookedRef}/history`, { token: guideToken });
    assert.equal(guideHist.status, 403);
  });

  it('TC-17: POST /uploads/image validates RBAC, rejects non-images, saves valid PNG and serves it via /uploads (Section 3.7)', async () => {
    const serverOrigin = baseUrl.replace(/\/api\/v1$/, '');
    // Minimal valid 1x1 PNG binary buffer
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    // 1. Customer must be blocked with 403 Forbidden
    const custForm = new FormData();
    custForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'test.png');
    const custRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: custForm,
    });
    assert.equal(custRes.status, 403);

    // 2. Non-image file must be rejected with 400 Bad Request
    const badForm = new FormData();
    badForm.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'malicious.txt');
    const badRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    // 3. Hotel Owner uploads valid PNG -> 201 Created and served statically from /uploads
    const goodForm = new FormData();
    goodForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'hotel-cover.png');
    const goodRes = await fetch(`${baseUrl}/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerToken}` },
      body: goodForm,
    });
    assert.equal(goodRes.status, 201);
    const payload = (await goodRes.json()) as {
      success: boolean;
      data: { imageUrl: string; filename: string };
    };
    assert.equal(payload.success, true);
    assert.ok(payload.data.imageUrl.startsWith('/uploads/ceylora-'));

    const staticRes = await fetch(`${serverOrigin}${payload.data.imageUrl}`);
    assert.equal(staticRes.status, 200);
    const servedBuf = Buffer.from(await staticRes.arrayBuffer());
    assert.equal(servedBuf.length, pngBytes.length);

    // Clean up test upload artifact
    const savedPath = path.join(UPLOADS_DIR, payload.data.filename);
    if (fs.existsSync(savedPath)) {
      fs.unlinkSync(savedPath);
    }
  });

  it('TC-18: Hotel Owner can create a hotel with a custom Sri Lankan city/district and starter room (FR-05)', async () => {
    const uniqueCity = `QA Custom City ${Date.now()}`;
    const createRes = await apiRequest('/hotels', {
      method: 'POST',
      token: ownerToken,
      body: {
        customLocation: {
          name: uniqueCity,
          district: 'Nuwara Eliya',
          category: 'Hill Country',
        },
        name: 'QA Tea Mist Retreat',
        address: 'No. 18, Lake Gregory Road, Nuwara Eliya',
        description: 'Boutique highland villa overlooking lush tea estates and Lake Gregory.',
        initialRoom: {
          roomType: 'Lake View Suite',
          capacity: 2,
          pricePerNight: 34000,
          facilities: ['Free Wi-Fi', 'Fireplace', 'Breakfast'],
        },
      },
    });

    assert.equal(createRes.status, 201);
    const createdHotel = createRes.json.data as {
      hotelId: number;
      approvalStatus: string;
      destinationId: number;
      destination: { name: string; district: string; latitude: string | null };
      rooms: { roomId: number; roomType: string }[];
    };

    assert.equal(createdHotel.approvalStatus, 'PENDING');
    assert.equal(createdHotel.destination.name, uniqueCity);
    assert.equal(createdHotel.destination.district, 'Nuwara Eliya');
    assert.ok(createdHotel.destination.latitude !== null);
    assert.equal(createdHotel.rooms.length, 1);
    assert.equal(createdHotel.rooms[0].roomType, 'Lake View Suite');

    // Clean up test hotel & custom destination
    await prisma.hotel.delete({ where: { hotelId: createdHotel.hotelId } });
    await prisma.destination.delete({ where: { destinationId: createdHotel.destinationId } });
  });

  it('TC-19: Admin can create, edit role/details, suspend, and safely delete users across roles (FR-12)', async () => {
    const uniqueEmail = `qa-owner-${Date.now()}@ceylora.lk`;

    // 1. Admin creates a new Hotel Owner account
    const createRes = await apiRequest('/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'QA Hotel Partner',
        email: uniqueEmail,
        phone: '+94 77 999 0001',
        role: 'HOTEL_OWNER',
        password: 'Partner123!',
      },
    });
    assert.equal(createRes.status, 201);
    const createdUser = createRes.json.data as { userId: number; role: string; fullName: string };
    assert.equal(createdUser.role, 'HOTEL_OWNER');

    // 2. Admin edits user details and switches role to GUIDE + suspends
    const editRes = await apiRequest(`/admin/users/${createdUser.userId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        fullName: 'QA Local Guide Partner',
        role: 'GUIDE',
        accountStatus: 'SUSPENDED',
      },
    });
    assert.equal(editRes.status, 200);
    const updatedUser = editRes.json.data as { role: string; accountStatus: string; fullName: string };
    assert.equal(updatedUser.role, 'GUIDE');
    assert.equal(updatedUser.accountStatus, 'SUSPENDED');
    assert.equal(updatedUser.fullName, 'QA Local Guide Partner');

    // 3. Admin cannot delete an existing user who has bookings/hotels (409 Conflict)
    const dashRes = await apiRequest('/admin/dashboard', { token: adminToken });
    const allUsers = (dashRes.json.data as { users: { userId: number; email: string }[] }).users;
    const ownerRow = allUsers.find((u) => u.email === 'owner@ceylora.lk');
    assert.ok(ownerRow);
    const blockedDel = await apiRequest(`/admin/users/${ownerRow.userId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(blockedDel.status, 409);

    // 4. Admin safely deletes the clean test user (200 OK)
    const delRes = await apiRequest(`/admin/users/${createdUser.userId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delRes.status, 200);
  });
});
