import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

interface LiveCustomerBooking {
  bookingReference: string;
  serviceType: 'HOTEL' | 'TOUR' | 'GUIDE';
  serviceId: number;
  title: string;
  location: string;
  startDate: string;
  endDate: string | null;
  guests: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  imageUrl: string;
  reviewed: boolean;
}

interface LiveWishlistItem {
  wishlistId: number;
  destinationId: number;
  destination: {
    destinationId: number;
    name: string;
    district: string;
    category: string;
    images: { imageUrl: string; altText?: string }[];
  };
}

@Component({
  selector: 'app-customer-dashboard',
  imports: [RouterLink, StatusBadge, DatePipe],
  template: `
    <section id="overview" class="dash-hero">
      <img
        src="/images/aerial-sri-lanka-coast.jpg"
        alt="Aerial Sri Lankan beach and turquoise waves"
        class="dash-hero__bg"
      />
      <div class="dash-hero__scrim"></div>
      <div class="dash-hero__content">
        <p class="dash-hero__eyebrow">Tourist / Customer Workspace</p>
        <h1>Welcome back, {{ auth.currentUser()?.fullName || 'Traveller' }}</h1>
        <p>
          Track live hotel, tour, and local guide booking statuses directly from PostgreSQL, cancel
          active requests, and review completed Sri Lankan experiences.
        </p>
      </div>
      <div class="dash-hero__actions">
        <a routerLink="/hotels" class="btn btn--white-pill">Book a Hotel &rarr;</a>
        <a routerLink="/tours" class="btn btn--outline">Browse Tours</a>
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
        <span>My Bookings</span>
        <strong>{{ bookings().length }}</strong>
        <small>Live PostgreSQL records</small>
      </div>
      <div class="kpi-card">
        <span>Confirmed Trips</span>
        <strong>{{ confirmedCount() }}</strong>
        <small>Approved by providers</small>
      </div>
      <div class="kpi-card">
        <span>Pending Requests</span>
        <strong>{{ pendingCount() }}</strong>
        <small>Awaiting provider response</small>
      </div>
      <div class="kpi-card">
        <span>Saved Wishlists</span>
        <strong>{{ wishlists().length }}</strong>
        <small>Favourite destinations</small>
      </div>
    </section>

    <section id="bookings" class="dash-panel">
      <div class="dash-panel__head">
        <h2>My Booking History</h2>
        <div class="dash-tabs" role="tablist" aria-label="Filter booking status">
          @for (tab of statusTabs; track tab) {
            <button
              type="button"
              [class.active]="selectedStatus() === tab"
              (click)="selectedStatus.set(tab)"
            >
              {{ tab }}
            </button>
          }
        </div>
      </div>

      @if (isLoading()) {
        <p>Loading your bookings...</p>
      } @else {
        <div class="booking-list">
          @for (item of filteredBookings(); track item.bookingReference) {
            <article class="booking-row">
              <img [src]="item.imageUrl" [alt]="item.title" class="booking-row__thumb" />
              <div class="booking-row__info">
                <span class="booking-row__ref">
                  {{ item.bookingReference }} · {{ item.serviceType }}
                </span>
                <h3>{{ item.title }}</h3>
                <p>
                  {{ item.location }} ·
                  {{ item.startDate | date: 'mediumDate' }}
                  @if (item.endDate) {
                    – {{ item.endDate | date: 'mediumDate' }}
                  }
                  · {{ item.guests }} Guests
                </p>
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="item.status" />
                <strong>LKR {{ item.totalAmount.toLocaleString() }}</strong>
                <div class="dash-btn-row">
                  @if (item.status === 'PENDING' || item.status === 'CONFIRMED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="cancelBooking(item.bookingReference)"
                    >
                      Cancel Booking
                    </button>
                  }
                  @if (item.status === 'COMPLETED' && !item.reviewed) {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="reviewingRef.set(item.bookingReference)"
                    >
                      Write Review
                    </button>
                  }
                  @if (item.reviewed) {
                    <span class="booking-row__ref">&#10003; Review Submitted</span>
                  }
                </div>
              </div>
            </article>

            @if (reviewingRef() === item.bookingReference) {
              <form class="dash-inline-form" (submit)="submitReview(item.bookingReference, $event)">
                <div class="dash-form-row">
                  <select
                    [value]="reviewRating()"
                    (change)="reviewRating.set(+$any($event.target).value)"
                  >
                    <option value="5">★★★★★ — 5 / 5 Excellent</option>
                    <option value="4">★★★★☆ — 4 / 5 Very Good</option>
                    <option value="3">★★★☆☆ — 3 / 5 Good</option>
                    <option value="2">★★☆☆☆ — 2 / 5 Fair</option>
                    <option value="1">★☆☆☆☆ — 1 / 5 Poor</option>
                  </select>
                  <input
                    type="text"
                    [value]="reviewComment()"
                    (input)="reviewComment.set($any($event.target).value)"
                    placeholder="Share your honest experience (minimum 5 characters)..."
                    minlength="5"
                    required
                  />
                </div>
                <div class="dash-btn-row">
                  <button type="submit" class="dash-btn dash-btn--approve">Submit Review</button>
                  <button type="button" class="dash-btn" (click)="reviewingRef.set(null)">
                    Cancel
                  </button>
                </div>
              </form>
            }
          } @empty {
            <p>
              You have no bookings under this filter yet.
              <a routerLink="/hotels">Explore approved Sri Lankan hotels &rarr;</a>
            </p>
          }
        </div>
      }
    </section>

    <section id="wishlists" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Saved Wishlists</h2>
        <a routerLink="/destinations" class="section__link">Explore Destinations &rarr;</a>
      </div>

      <div class="dash-photo-grid">
        @for (item of wishlists(); track item.wishlistId) {
          <article class="dash-card">
            <div class="dash-card__media">
              <img
                [src]="item.destination.images[0]?.imageUrl || '/images/sigiriya.jpg'"
                [alt]="item.destination.name"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ item.destination.category }}</span>
            </div>
            <div class="dash-card__body">
              <h3>{{ item.destination.name }}</h3>
              <p>{{ item.destination.district }} District</p>
              <div class="dash-card__footer">
                <a routerLink="/hotels" class="section__link">Find Hotels</a>
                <button
                  type="button"
                  class="dash-btn dash-btn--danger"
                  (click)="removeWishlist(item.destinationId)"
                >
                  Remove
                </button>
              </div>
            </div>
          </article>
        } @empty {
          <p>No saved destinations yet — click any destination below to add to your trip!</p>
        }
      </div>
    </section>

    <section class="dash-panel">
      <div class="dash-panel__head">
        <h2>Discover Your Next Sri Lankan Escape</h2>
        <a routerLink="/destinations" class="section__link">See all destinations &rarr;</a>
      </div>
      <div class="dash-gallery-strip">
        @for (spot of inspirationPhotos; track spot.title) {
          <a [routerLink]="spot.route" class="dash-photo-tile">
            <img [src]="spot.imageUrl" [alt]="spot.title" loading="lazy" />
            <div class="dash-photo-tile__scrim"></div>
            <div class="dash-photo-tile__body">
              <span>{{ spot.tag }}</span>
              <strong>{{ spot.title }}</strong>
              <small>{{ spot.subtitle }}</small>
            </div>
          </a>
        }
      </div>
    </section>

    <section id="profile" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Account Profile &amp; Security</h2>
        <a routerLink="/dashboard/profile" class="btn btn--primary">Open Full Profile &rarr;</a>
      </div>
      @if (auth.currentUser(); as user) {
        <div class="kpi-grid" style="margin-bottom: 0">
          <div class="kpi-card">
            <span>Full Name</span>
            <strong style="font-size: 1.05rem">{{ user.fullName }}</strong>
          </div>
          <div class="kpi-card">
            <span>Email Address</span>
            <strong style="font-size: 0.94rem">{{ user.email }}</strong>
          </div>
          <div class="kpi-card">
            <span>Phone</span>
            <strong style="font-size: 1rem">{{ user.phone || 'Not set yet' }}</strong>
          </div>
          <div class="kpi-card">
            <span>Account Status</span>
            <strong style="font-size: 1rem">{{ user.accountStatus }}</strong>
          </div>
        </div>
      }
    </section>
  `,
})
export class CustomerDashboard implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly statusTabs = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
  protected readonly inspirationPhotos = [
    {
      title: 'Kandy Temple & Lake',
      subtitle: 'Sacred cultural heritage at twilight',
      tag: 'Culture',
      imageUrl: '/images/kandy-temple-lake.jpg',
      route: '/destinations',
    },
    {
      title: 'Nuwara Eliya Tea Hills',
      subtitle: 'Misty estates & planter bungalows',
      tag: 'Hill Country',
      imageUrl: '/images/nuwara-eliya-tea.jpg',
      route: '/tours',
    },
    {
      title: 'Luxury Hillside Suites',
      subtitle: 'Handcrafted teak villas & valley views',
      tag: 'Boutique Stays',
      imageUrl: '/images/luxury-villa-suite.jpg',
      route: '/hotels',
    },
    {
      title: 'Ceylon Veranda Dining',
      subtitle: 'Hoppers, curries & pure Ceylon tea',
      tag: 'Hospitality',
      imageUrl: '/images/sri-lankan-cuisine.jpg',
      route: '/hotels',
    },
    {
      title: 'Mirissa Golden Coast',
      subtitle: 'Sunset palms & ocean surf breaks',
      tag: 'Beach',
      imageUrl: '/images/mirissa-beach.jpg',
      route: '/destinations',
    },
    {
      title: 'Yala Wildlife Safari',
      subtitle: 'Wild elephants & coastal lagoons',
      tag: 'Wildlife',
      imageUrl: '/images/yala-safari.jpg',
      route: '/tours',
    },
  ];
  protected readonly selectedStatus = signal('ALL');
  protected readonly isLoading = signal(true);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly bookings = signal<LiveCustomerBooking[]>([]);
  protected readonly wishlists = signal<LiveWishlistItem[]>([]);

  protected readonly reviewingRef = signal<string | null>(null);
  protected readonly reviewRating = signal(5);
  protected readonly reviewComment = signal('');

  protected readonly filteredBookings = computed(() => {
    const status = this.selectedStatus();
    if (status === 'ALL') return this.bookings();
    return this.bookings().filter((b) => b.status === status);
  });

  protected readonly confirmedCount = computed(
    () => this.bookings().filter((b) => b.status === 'CONFIRMED').length
  );
  protected readonly pendingCount = computed(
    () => this.bookings().filter((b) => b.status === 'PENDING').length
  );

  ngOnInit(): void {
    this.loadData();
  }

  protected cancelBooking(reference: string): void {
    this.errorMessage.set(null);
    this.api.patch(`/me/bookings/${reference}/cancel`, {}).subscribe({
      next: () => {
        this.toastMessage.set(`Booking ${reference} was cancelled.`);
        this.loadData();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not cancel booking.'
        );
      },
    });
  }

  protected submitReview(bookingReference: string, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.api
      .post('/reviews', {
        bookingReference,
        rating: this.reviewRating(),
        comment: this.reviewComment(),
      })
      .subscribe({
        next: () => {
          this.reviewingRef.set(null);
          this.reviewComment.set('');
          this.toastMessage.set(
            `Review for ${bookingReference} submitted for administrator moderation.`
          );
          this.loadData();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not submit review.'
          );
        },
      });
  }

  protected removeWishlist(destinationId: number): void {
    this.api.delete(`/wishlists/${destinationId}`).subscribe({
      next: () => {
        this.wishlists.update((list) => list.filter((w) => w.destinationId !== destinationId));
      },
    });
  }

  private loadData(): void {
    this.isLoading.set(true);
    this.api.get<LiveCustomerBooking[]>('/me/bookings').subscribe({
      next: (res) => {
        this.bookings.set(res.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Could not load bookings from the backend API.');
      },
    });

    if (this.auth.currentRole() === 'CUSTOMER') {
      this.api.get<LiveWishlistItem[]>('/wishlists').subscribe({
        next: (res) => this.wishlists.set(res.data ?? []),
      });
    }
  }
}
