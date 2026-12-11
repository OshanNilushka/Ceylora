import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

interface OwnerDestination {
  destinationId: number;
  name: string;
  district: string;
}

interface OwnerRoom {
  roomId: number;
  hotelId: number;
  roomType: string;
  capacity: number;
  pricePerNight: string | number;
  facilities: string[];
  activeStatus: boolean;
}

interface OwnerHotel {
  hotelId: number;
  name: string;
  description: string;
  address: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string }[];
  };
  rooms: OwnerRoom[];
}

interface ProviderBooking {
  bookingReference: string;
  title: string;
  customerName: string;
  customerEmail: string;
  startDate: string;
  endDate: string | null;
  guests: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  imageUrl: string;
}

@Component({
  selector: 'app-hotel-owner-dashboard',
  imports: [StatusBadge, DatePipe],
  template: `
    <section id="overview" class="dash-hero">
      <img
        src="/images/boutique-hotel.jpg"
        alt="Sri Lankan luxury boutique eco-resort and infinity pool"
        class="dash-hero__bg"
      />
      <div class="dash-hero__scrim"></div>
      <div class="dash-hero__content">
        <p class="dash-hero__eyebrow">Hotel Owner Portal · RBAC Protected</p>
        <h1>Manage Stays, {{ auth.currentUser()?.fullName || 'Partner' }}</h1>
        <p>
          Create hotels (reviewed by Admin before public listing), add rooms &amp; facilities,
          toggle availability, and confirm or reject incoming customer booking requests.
        </p>
      </div>
      <div class="dash-hero__actions">
        <button
          type="button"
          class="btn btn--white-pill"
          (click)="showCreateHotel.set(!showCreateHotel()); showAddRoom.set(false)"
        >
          {{ showCreateHotel() ? 'Close' : '+ New Hotel' }}
        </button>
        <button
          type="button"
          class="btn btn--outline"
          (click)="showAddRoom.set(!showAddRoom()); showCreateHotel.set(false)"
        >
          {{ showAddRoom() ? 'Close' : '+ Add Room' }}
        </button>
      </div>
    </section>

    @if (toastMessage()) {
      <div class="dash-toast" role="status">{{ toastMessage() }}</div>
    }
    @if (errorMessage()) {
      <div class="dash-toast" style="background: #fee2e2; color: #991b1b; border-color: #fecaca" role="alert">
        {{ errorMessage() }}
      </div>
    }

    <section class="kpi-grid">
      <div class="kpi-card">
        <span>My Hotels</span>
        <strong>{{ hotels().length }}</strong>
        <small>{{ approvedHotelCount() }} approved publicly</small>
      </div>
      <div class="kpi-card">
        <span>Total Rooms</span>
        <strong>{{ totalRoomCount() }}</strong>
        <small>Across your properties</small>
      </div>
      <div class="kpi-card">
        <span>Pending Requests</span>
        <strong>{{ pendingCount() }}</strong>
        <small>Awaiting your decision</small>
      </div>
      <div class="kpi-card">
        <span>Confirmed Value</span>
        <strong>LKR {{ confirmedRevenue().toLocaleString() }}</strong>
        <small>Conflict-checked bookings</small>
      </div>
    </section>

    @if (showCreateHotel()) {
      <section class="dash-panel">
        <div class="dash-panel__head">
          <h2>Submit New Hotel Listing (Requires Admin Approval)</h2>
        </div>
        <form class="dash-inline-form" (submit)="createHotel($event)">
          <div class="dash-form-row">
            <select
              [value]="newHotelDestId()"
              (change)="newHotelDestId.set(+$any($event.target).value)"
              required
            >
              @for (d of destinations(); track d.destinationId) {
                <option [value]="d.destinationId">{{ d.name }} ({{ d.district }})</option>
              }
            </select>
            <input
              type="text"
              placeholder="Hotel Name (e.g., Ella Cloud View Villa)"
              [value]="newHotelName()"
              (input)="newHotelName.set($any($event.target).value)"
              required
            />
            <input
              type="text"
              placeholder="Street Address"
              [value]="newHotelAddress()"
              (input)="newHotelAddress.set($any($event.target).value)"
              required
            />
          </div>
          <textarea
            rows="2"
            placeholder="Describe your hotel, views, and guest experience..."
            [value]="newHotelDescription()"
            (input)="newHotelDescription.set($any($event.target).value)"
            required
          ></textarea>
          <div class="dash-btn-row">
            <button type="submit" class="dash-btn dash-btn--approve">Submit Hotel for Approval</button>
          </div>
        </form>
      </section>
    }

    @if (showAddRoom()) {
      <section class="dash-panel">
        <div class="dash-panel__head">
          <h2>Add Room to Your Hotel</h2>
        </div>
        <form class="dash-inline-form" (submit)="addRoom($event)">
          <div class="dash-form-row">
            <select
              [value]="selectedHotelId()"
              (change)="selectedHotelId.set(+$any($event.target).value)"
              required
            >
              @for (h of hotels(); track h.hotelId) {
                <option [value]="h.hotelId">{{ h.name }} ({{ h.approvalStatus }})</option>
              }
            </select>
            <input
              type="text"
              placeholder="Room Type (e.g., Sunset Ocean Suite)"
              [value]="newRoomType()"
              (input)="newRoomType.set($any($event.target).value)"
              required
            />
            <input
              type="number"
              min="1"
              max="20"
              placeholder="Capacity"
              [value]="newRoomCapacity()"
              (input)="newRoomCapacity.set(+$any($event.target).value)"
              required
            />
            <input
              type="number"
              min="1000"
              step="500"
              placeholder="Price / Night (LKR)"
              [value]="newRoomPrice()"
              (input)="newRoomPrice.set(+$any($event.target).value)"
              required
            />
          </div>
          <input
            type="text"
            placeholder="Facilities (comma-separated, e.g. Free Wi-Fi, Pool, Breakfast)"
            [value]="newRoomFacilities()"
            (input)="newRoomFacilities.set($any($event.target).value)"
          />
          <div class="dash-btn-row">
            <button type="submit" class="dash-btn dash-btn--approve">Save Room Listing</button>
          </div>
        </form>
      </section>
    }

    <section id="reservations" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Incoming Room Booking Requests</h2>
      </div>

      <div class="booking-list">
        @for (req of reservations(); track req.bookingReference) {
          <article class="booking-row">
            <img [src]="req.imageUrl" [alt]="req.title" class="booking-row__thumb" />
            <div class="booking-row__info">
              <span class="booking-row__ref">
                {{ req.bookingReference }} · Customer: {{ req.customerName }} ({{ req.customerEmail }})
              </span>
              <h3>{{ req.title }}</h3>
              <p>
                {{ req.startDate | date: 'mediumDate' }} – {{ req.endDate | date: 'mediumDate' }} ·
                {{ req.guests }} Guests
              </p>
            </div>
            <div class="booking-row__side">
              <app-status-badge [status]="req.status" />
              <strong>LKR {{ req.totalAmount.toLocaleString() }}</strong>
              @if (req.status === 'PENDING') {
                <div class="dash-btn-row">
                  <button
                    type="button"
                    class="dash-btn dash-btn--approve"
                    (click)="updateBooking(req.bookingReference, 'CONFIRMED')"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    class="dash-btn dash-btn--danger"
                    (click)="updateBooking(req.bookingReference, 'REJECTED')"
                  >
                    Reject
                  </button>
                </div>
              } @else if (req.status === 'CONFIRMED') {
                <button
                  type="button"
                  class="dash-btn"
                  (click)="updateBooking(req.bookingReference, 'COMPLETED')"
                >
                  Mark Completed
                </button>
              }
            </div>
          </article>
        } @empty {
          <p>No room booking requests received yet for your hotels.</p>
        }
      </div>
    </section>

    <section id="properties" class="dash-panel">
      <div class="dash-panel__head">
        <h2>My Hotels &amp; Room Availability</h2>
      </div>

      <div class="dash-photo-grid">
        @for (hotel of hotels(); track hotel.hotelId) {
          <article class="dash-card">
            <div class="dash-card__media">
              <img
                [src]="hotel.destination.images[0]?.imageUrl || '/images/boutique-hotel.jpg'"
                [alt]="hotel.name"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ hotel.approvalStatus }}</span>
            </div>
            <div class="dash-card__body">
              <h3>{{ hotel.name }}</h3>
              <p>{{ hotel.destination.name }} · {{ hotel.address }}</p>

              @for (room of hotel.rooms; track room.roomId) {
                <div class="dash-card__footer">
                  <div>
                    <strong>{{ room.roomType }}</strong>
                    <div style="font-size: 0.76rem; color: var(--color-text-muted)">
                      LKR {{ (+room.pricePerNight).toLocaleString() }}/night · Max {{ room.capacity }}
                    </div>
                  </div>
                  <button
                    type="button"
                    class="dash-btn"
                    (click)="toggleRoomAvailability(room)"
                  >
                    {{ room.activeStatus ? 'Active · Pause' : 'Paused · Activate' }}
                  </button>
                </div>
              } @empty {
                <p style="font-style: italic">No rooms added yet — click "+ Add Room" above.</p>
              }
            </div>
          </article>
        } @empty {
          <p>You have not added any hotels yet. Click "+ New Hotel" to get started.</p>
        }
      </div>
    </section>

    <section class="dash-panel">
      <div class="dash-panel__head">
        <h2>Hospitality &amp; Suite Media Showcase</h2>
      </div>
      <div class="dash-gallery-strip">
        @for (photo of hospitalityShowcase; track photo.title) {
          <div class="dash-photo-tile">
            <img [src]="photo.imageUrl" [alt]="photo.title" loading="lazy" />
            <div class="dash-photo-tile__scrim"></div>
            <div class="dash-photo-tile__body">
              <span>{{ photo.tag }}</span>
              <strong>{{ photo.title }}</strong>
              <small>{{ photo.subtitle }}</small>
            </div>
          </div>
        }
      </div>
    </section>
  `,
})
export class HotelOwnerDashboard implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly hotels = signal<OwnerHotel[]>([]);
  protected readonly hospitalityShowcase = [
    {
      tag: 'Interior Suite',
      title: 'Teak Four-Poster Hill Suite',
      subtitle: 'Panoramic balcony overlooking misty tea valleys',
      imageUrl: '/images/luxury-villa-suite.jpg',
    },
    {
      tag: 'Resort Pool',
      title: 'Twilight Infinity Terrace',
      subtitle: 'Signature eco-resort architecture in Ella',
      imageUrl: '/images/boutique-hotel.jpg',
    },
    {
      tag: 'Guest Dining',
      title: 'Authentic Ceylon Veranda Breakfast',
      subtitle: 'Hoppers, clay-pot curries & pure Ceylon tea',
      imageUrl: '/images/sri-lankan-cuisine.jpg',
    },
    {
      tag: 'Coastal Location',
      title: 'Galle Fort & Mirissa Views',
      subtitle: 'Oceanfront boutique retreats in the south',
      imageUrl: '/images/mirissa-beach.jpg',
    },
  ];
  protected readonly destinations = signal<OwnerDestination[]>([]);
  protected readonly reservations = signal<ProviderBooking[]>([]);

  protected readonly showCreateHotel = signal(false);
  protected readonly showAddRoom = signal(false);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  // New hotel fields
  protected readonly newHotelDestId = signal(1);
  protected readonly newHotelName = signal('');
  protected readonly newHotelAddress = signal('');
  protected readonly newHotelDescription = signal('');

  // New room fields
  protected readonly selectedHotelId = signal(0);
  protected readonly newRoomType = signal('');
  protected readonly newRoomCapacity = signal(2);
  protected readonly newRoomPrice = signal(32000);
  protected readonly newRoomFacilities = signal('Free Wi-Fi, Breakfast Included, Mountain View');

  protected readonly approvedHotelCount = computed(
    () => this.hotels().filter((h) => h.approvalStatus === 'APPROVED').length
  );
  protected readonly totalRoomCount = computed(() =>
    this.hotels().reduce((sum, h) => sum + h.rooms.length, 0)
  );
  protected readonly pendingCount = computed(
    () => this.reservations().filter((r) => r.status === 'PENDING').length
  );
  protected readonly confirmedRevenue = computed(() =>
    this.reservations()
      .filter((r) => r.status === 'CONFIRMED' || r.status === 'COMPLETED')
      .reduce((sum, r) => sum + r.totalAmount, 0)
  );

  ngOnInit(): void {
    this.loadAll();
  }

  protected createHotel(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    this.api
      .post('/hotels', {
        destinationId: this.newHotelDestId(),
        name: this.newHotelName(),
        address: this.newHotelAddress(),
        description: this.newHotelDescription(),
      })
      .subscribe({
        next: (res) => {
          this.showCreateHotel.set(false);
          this.newHotelName.set('');
          this.newHotelAddress.set('');
          this.newHotelDescription.set('');
          this.toastMessage.set(res.message);
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not create hotel.'
          );
        },
      });
  }

  protected addRoom(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    const facilities = this.newRoomFacilities()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.api
      .post('/rooms', {
        hotelId: this.selectedHotelId(),
        roomType: this.newRoomType(),
        capacity: this.newRoomCapacity(),
        pricePerNight: this.newRoomPrice(),
        facilities,
      })
      .subscribe({
        next: () => {
          this.showAddRoom.set(false);
          this.newRoomType.set('');
          this.toastMessage.set('Room added successfully!');
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not create room.'
          );
        },
      });
  }

  protected toggleRoomAvailability(room: OwnerRoom): void {
    this.api
      .patch(`/rooms/${room.roomId}`, { activeStatus: !room.activeStatus })
      .subscribe({
        next: () => {
          this.toastMessage.set(
            `Room "${room.roomType}" is now ${!room.activeStatus ? 'ACTIVE' : 'PAUSED'}.`
          );
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not update room.'
          );
        },
      });
  }

  protected updateBooking(reference: string, status: 'CONFIRMED' | 'REJECTED' | 'COMPLETED'): void {
    this.errorMessage.set(null);
    this.api.patch(`/provider/bookings/${reference}`, { status }).subscribe({
      next: () => {
        this.toastMessage.set(`Booking ${reference} updated to ${status}.`);
        this.loadAll();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update booking.'
        );
      },
    });
  }

  private loadAll(): void {
    this.api.get<OwnerHotel[]>('/hotels/mine').subscribe({
      next: (res) => {
        const list = res.data ?? [];
        this.hotels.set(list);
        if (list.length > 0 && !this.selectedHotelId()) {
          this.selectedHotelId.set(list[0].hotelId);
        }
      },
    });

    this.api.get<OwnerDestination[]>('/destinations').subscribe({
      next: (res) => {
        const list = res.data ?? [];
        this.destinations.set(list);
        if (list.length > 0) {
          this.newHotelDestId.set(list[0].destinationId);
        }
      },
    });

    this.api.get<ProviderBooking[]>('/provider/bookings').subscribe({
      next: (res) => {
        this.reservations.set(Array.isArray(res.data) ? res.data : []);
      },
    });
  }
}
