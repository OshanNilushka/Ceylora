import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { BookingTimeline } from '../../../shared/components/booking-timeline/booking-timeline';

type ExploreTab = 'hotels' | 'tours' | 'guides' | 'destinations';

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

interface LiveHotelItem {
  hotelId: number;
  name: string;
  description: string;
  address: string;
  imageUrl?: string | null;
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string; altText?: string }[];
  };
  rooms: {
    roomId: number;
    roomType: string;
    capacity: number;
    pricePerNight: string | number;
    facilities: string[];
  }[];
}

interface LiveTourItem {
  tourId: number;
  title: string;
  description: string;
  duration: string;
  price: string | number;
  capacity: number;
  imageUrl?: string | null;
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string }[];
  };
  guide: {
    user: { fullName: string };
  };
}

interface LiveGuideItem {
  guideId: number;
  bio: string;
  languages: string[];
  experience: string;
  serviceArea: string;
  dailyRate: string | number;
  profileImage?: string | null;
  user: { fullName: string };
}

interface LiveDestinationItem {
  destinationId: number;
  name: string;
  description: string;
  district: string;
  category: string;
  images: { imageUrl: string; altText?: string }[];
}

@Component({
  selector: 'app-customer-dashboard',
  imports: [RouterLink, StatusBadge, BookingTimeline, DatePipe],
  template: `
    <section id="overview" class="dash-hero">
      <img
        src="/images/aerial-sri-lanka-coast.jpg"
        alt="Aerial Sri Lankan beach and turquoise waves"
        class="dash-hero__bg"
      />
      <div class="dash-hero__scrim"></div>
      <div class="dash-hero__content">
        <p class="dash-hero__eyebrow">Tourist / Customer All-in-One Travel Hub</p>
        <h1>Welcome back, {{ auth.currentUser()?.fullName || 'Traveller' }}</h1>
        <p>
          Explore approved Sri Lankan hotels, tours, local guides, and destinations — book directly,
          track live statuses, manage wishlists, and submit reviews all in one dashboard.
        </p>
      </div>
      <div class="dash-hero__actions">
        <button type="button" class="btn btn--white-pill" (click)="jumpToExplore('hotels')">
          Browse Hotels &rarr;
        </button>
        <button type="button" class="btn btn--outline" (click)="jumpToExplore('tours')">
          Tours &amp; Guides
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
        <span>Approved Hotels</span>
        <strong>{{ hotels().length }}</strong>
        <small>Ready to book right here</small>
      </div>
      <div class="kpi-card">
        <span>My Bookings</span>
        <strong>{{ bookings().length }}</strong>
        <small>{{ confirmedCount() }} confirmed · {{ pendingCount() }} pending</small>
      </div>
      <div class="kpi-card">
        <span>Tours &amp; Guides</span>
        <strong>{{ tours().length + guides().length }}</strong>
        <small>{{ tours().length }} tours · {{ guides().length }} guides</small>
      </div>
      <div class="kpi-card">
        <span>Saved Wishlists</span>
        <strong>{{ wishlists().length }}</strong>
        <small>{{ destinations().length }} live destinations</small>
      </div>
    </section>

    <section id="explore" class="dash-panel">
      <div class="dash-panel__head">
        <div>
          <h2>Explore &amp; Book Sri Lanka (Live Catalog)</h2>
          <p class="sub-hint">
            All Admin-approved hotels, tour packages, local guides, and published destinations in one place.
          </p>
        </div>
        <div class="explore-controls">
          <input
            type="search"
            class="explore-search"
            placeholder="Filter by city, hotel, tour, or guide..."
            [value]="exploreQuery()"
            (input)="exploreQuery.set($any($event.target).value)"
            aria-label="Filter live catalog"
          />
          <button type="button" class="dash-btn" (click)="loadCatalog()">Refresh</button>
        </div>
      </div>

      <div class="dash-tabs" style="margin-bottom: 1.25rem" role="tablist" aria-label="Explore catalog tabs">
        <button
          type="button"
          [class.active]="exploreTab() === 'hotels'"
          (click)="exploreTab.set('hotels')"
        >
          Hotels ({{ filteredHotels().length }})
        </button>
        <button
          type="button"
          [class.active]="exploreTab() === 'tours'"
          (click)="exploreTab.set('tours')"
        >
          Tour Packages ({{ filteredTours().length }})
        </button>
        <button
          type="button"
          [class.active]="exploreTab() === 'guides'"
          (click)="exploreTab.set('guides')"
        >
          Local Guides ({{ filteredGuides().length }})
        </button>
        <button
          type="button"
          [class.active]="exploreTab() === 'destinations'"
          (click)="exploreTab.set('destinations')"
        >
          Destinations ({{ filteredDestinations().length }})
        </button>
      </div>

      @if (exploreTab() === 'hotels') {
        <div class="dash-photo-grid">
          @for (hotel of filteredHotels(); track hotel.hotelId) {
            <article class="dash-card">
              <div class="dash-card__media">
                <img
                  [src]="api.resolveImageUrl(hotel.imageUrl || hotel.destination.images[0]?.imageUrl, '/images/boutique-hotel.jpg')"
                  [alt]="hotel.name"
                  loading="lazy"
                />
                <span class="dash-card__badge">{{ hotel.destination.district }} District</span>
              </div>
              <div class="dash-card__body">
                <h3>{{ hotel.name }}</h3>
                <p>{{ hotel.destination.name }} · {{ hotel.address }}</p>
                <p class="card-desc">{{ hotel.description }}</p>

                <div class="mini-rooms">
                  @for (room of hotel.rooms; track room.roomId) {
                    <div class="mini-room">
                      <div>
                        <strong>{{ room.roomType }}</strong>
                        <small>
                          LKR {{ (+room.pricePerNight).toLocaleString() }}/night · Max {{ room.capacity }}
                        </small>
                      </div>
                      <button
                        type="button"
                        class="dash-btn dash-btn--approve"
                        (click)="toggleHotelRoomForm(room.roomId)"
                      >
                        {{ activeRoomId() === room.roomId ? 'Close' : 'Book Room' }}
                      </button>
                    </div>

                    @if (activeRoomId() === room.roomId) {
                      <form class="dash-inline-form" (submit)="bookHotelRoom(room.roomId, $event)">
                        <div class="dash-form-row">
                          <label class="mini-field">
                            <span>Check-in</span>
                            <input
                              type="date"
                              [value]="hotelCheckIn()"
                              (input)="hotelCheckIn.set($any($event.target).value)"
                              required
                            />
                          </label>
                          <label class="mini-field">
                            <span>Check-out</span>
                            <input
                              type="date"
                              [value]="hotelCheckOut()"
                              (input)="hotelCheckOut.set($any($event.target).value)"
                              required
                            />
                          </label>
                          <label class="mini-field">
                            <span>Guests (max {{ room.capacity }})</span>
                            <input
                              type="number"
                              min="1"
                              [max]="room.capacity"
                              [value]="hotelGuests()"
                              (input)="hotelGuests.set(+$any($event.target).value)"
                              required
                            />
                          </label>
                        </div>
                        <button
                          type="submit"
                          class="dash-btn dash-btn--approve"
                          [disabled]="isBooking()"
                        >
                          {{ isBooking() ? 'Submitting...' : 'Confirm Booking Request' }}
                        </button>
                      </form>
                    }
                  } @empty {
                    <p class="muted-note">Approved stay · Rooms will be listed by the hotel shortly.</p>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <p>No approved hotels matched your filter yet.</p>
          }
        </div>
      }

      @if (exploreTab() === 'tours') {
        <div class="dash-photo-grid">
          @for (tour of filteredTours(); track tour.tourId) {
            <article class="dash-card">
              <div class="dash-card__media">
                <img
                  [src]="api.resolveImageUrl(tour.imageUrl || tour.destination.images[0]?.imageUrl, '/images/ella-nine-arches.jpg')"
                  [alt]="tour.title"
                  loading="lazy"
                />
                <span class="dash-card__badge">{{ tour.duration }}</span>
              </div>
              <div class="dash-card__body">
                <h3>{{ tour.title }}</h3>
                <p>{{ tour.destination.name }} · Guide: {{ tour.guide.user.fullName }}</p>
                <p class="card-desc">{{ tour.description }}</p>
                <div class="dash-card__footer">
                  <strong>LKR {{ (+tour.price).toLocaleString() }} / guest</strong>
                  <button
                    type="button"
                    class="dash-btn dash-btn--approve"
                    (click)="activeTourId.set(activeTourId() === tour.tourId ? null : tour.tourId)"
                  >
                    {{ activeTourId() === tour.tourId ? 'Close' : 'Book Tour' }}
                  </button>
                </div>

                @if (activeTourId() === tour.tourId) {
                  <form class="dash-inline-form" (submit)="bookTour(tour.tourId, $event)">
                    <div class="dash-form-row">
                      <label class="mini-field">
                        <span>Tour Date</span>
                        <input
                          type="date"
                          [value]="tourDate()"
                          (input)="tourDate.set($any($event.target).value)"
                          required
                        />
                      </label>
                      <label class="mini-field">
                        <span>Guests (max {{ tour.capacity }})</span>
                        <input
                          type="number"
                          min="1"
                          [max]="tour.capacity"
                          [value]="tourGuests()"
                          (input)="tourGuests.set(+$any($event.target).value)"
                          required
                        />
                      </label>
                    </div>
                    <button type="submit" class="dash-btn dash-btn--approve" [disabled]="isBooking()">
                      {{ isBooking() ? 'Submitting...' : 'Submit Tour Request' }}
                    </button>
                  </form>
                }
              </div>
            </article>
          } @empty {
            <p>No approved tour packages matched your filter.</p>
          }
        </div>
      }

      @if (exploreTab() === 'guides') {
        <div class="dash-photo-grid">
          @for (guide of filteredGuides(); track guide.guideId) {
            <article class="dash-card">
              <div class="dash-card__media">
                <img
                  [src]="api.resolveImageUrl(guide.profileImage, '/images/local-guide-tour.jpg')"
                  [alt]="guide.user.fullName"
                  loading="lazy"
                />
                <span class="dash-card__badge">{{ guide.experience }}</span>
              </div>
              <div class="dash-card__body">
                <h3>{{ guide.user.fullName }}</h3>
                <p>{{ guide.serviceArea }} · {{ guide.languages.join(', ') }}</p>
                <p class="card-desc">{{ guide.bio }}</p>
                <div class="dash-card__footer">
                  <strong>LKR {{ (+guide.dailyRate).toLocaleString() }} / day</strong>
                  <button
                    type="button"
                    class="dash-btn dash-btn--approve"
                    (click)="activeGuideId.set(activeGuideId() === guide.guideId ? null : guide.guideId)"
                  >
                    {{ activeGuideId() === guide.guideId ? 'Close' : 'Request Guide' }}
                  </button>
                </div>

                @if (activeGuideId() === guide.guideId) {
                  <form class="dash-inline-form" (submit)="bookGuide(guide.guideId, $event)">
                    <div class="dash-form-row">
                      <label class="mini-field">
                        <span>Booking Date</span>
                        <input
                          type="date"
                          [value]="guideDate()"
                          (input)="guideDate.set($any($event.target).value)"
                          required
                        />
                      </label>
                      <label class="mini-field">
                        <span>Guests</span>
                        <input
                          type="number"
                          min="1"
                          max="15"
                          [value]="guideGuests()"
                          (input)="guideGuests.set(+$any($event.target).value)"
                          required
                        />
                      </label>
                    </div>
                    <button type="submit" class="dash-btn dash-btn--approve" [disabled]="isBooking()">
                      {{ isBooking() ? 'Submitting...' : 'Submit Guide Request' }}
                    </button>
                  </form>
                }
              </div>
            </article>
          } @empty {
            <p>No approved local guides matched your filter.</p>
          }
        </div>
      }

      @if (exploreTab() === 'destinations') {
        <div class="dash-photo-grid">
          @for (dest of filteredDestinations(); track dest.destinationId) {
            <article class="dash-card">
              <div class="dash-card__media">
                <img
                  [src]="api.resolveImageUrl(dest.images[0]?.imageUrl, '/images/sigiriya.jpg')"
                  [alt]="dest.name"
                  loading="lazy"
                />
                <span class="dash-card__badge">{{ dest.category }}</span>
              </div>
              <div class="dash-card__body">
                <h3>{{ dest.name }}</h3>
                <p>{{ dest.district }} District</p>
                <p class="card-desc">{{ dest.description }}</p>
                <div class="dash-card__footer">
                  <a [routerLink]="['/destinations', dest.destinationId]" class="section__link">
                    Map &amp; Guide &rarr;
                  </a>
                  @if (auth.currentRole() === 'CUSTOMER') {
                    <button
                      type="button"
                      class="dash-btn"
                      [class.dash-btn--approve]="!isWishlisted(dest.destinationId)"
                      (click)="toggleWishlist(dest.destinationId, dest.name)"
                    >
                      {{ isWishlisted(dest.destinationId) ? '♥ Saved' : '♡ Save' }}
                    </button>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <p>No published destinations matched your filter.</p>
          }
        </div>
      }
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
              <img
                [src]="api.resolveImageUrl(item.imageUrl, '/images/boutique-hotel.jpg')"
                [alt]="item.title"
                class="booking-row__thumb"
              />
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
                  <button
                    type="button"
                    class="dash-btn"
                    (click)="toggleHistory(item.bookingReference)"
                  >
                    {{ historyRef() === item.bookingReference ? 'Hide History' : 'History' }}
                  </button>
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

            @if (historyRef() === item.bookingReference) {
              <app-booking-timeline [bookingReference]="item.bookingReference" />
            }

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
              You have no bookings under this filter yet. Pick any hotel, tour, or guide above to
              submit your first booking!
            </p>
          }
        </div>
      }
    </section>

    <section id="wishlists" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Saved Wishlists</h2>
        <button type="button" class="dash-btn" (click)="jumpToExplore('destinations')">
          Browse Destinations &rarr;
        </button>
      </div>

      <div class="dash-photo-grid">
        @for (item of wishlists(); track item.wishlistId) {
          <article class="dash-card">
            <div class="dash-card__media">
              <img
                [src]="api.resolveImageUrl(item.destination.images[0]?.imageUrl, '/images/sigiriya.jpg')"
                [alt]="item.destination.name"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ item.destination.category }}</span>
            </div>
            <div class="dash-card__body">
              <h3>{{ item.destination.name }}</h3>
              <p>{{ item.destination.district }} District</p>
              <div class="dash-card__footer">
                <a [routerLink]="['/destinations', item.destinationId]" class="section__link">
                  Map &amp; Stays
                </a>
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
          <p>No saved destinations yet — click "♡ Save" in the Destinations tab above!</p>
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
  styles: `
    .sub-hint {
      margin: 0.2rem 0 0;
      font-size: 0.82rem;
      color: var(--color-text-muted);
    }

    .explore-controls {
      display: flex;
      gap: 0.5rem;
      align-items: center;
      flex-wrap: wrap;
    }

    .explore-search {
      min-width: 240px;
      padding: 0.5rem 0.9rem;
      border-radius: 999px;
      border: 1px solid var(--color-border);
      background: #ffffff;
      font-size: 0.86rem;
      color: var(--color-text);
    }

    .card-desc {
      margin: 0.35rem 0 0.75rem;
      font-size: 0.84rem;
      color: var(--color-text-muted);
      line-height: 1.45;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .mini-rooms {
      display: grid;
      gap: 0.55rem;
      margin-top: 0.5rem;
      padding-top: 0.65rem;
      border-top: 1px solid var(--color-border);
    }

    .mini-room {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      padding: 0.55rem 0.7rem;
      border-radius: 0.6rem;
      background: #f5f9f9;
      border: 1px solid var(--color-border);

      strong {
        display: block;
        font-size: 0.84rem;
        color: var(--color-primary-dark);
      }

      small {
        font-size: 0.74rem;
        color: var(--color-text-muted);
      }
    }

    .mini-field {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      flex: 1;
      min-width: 110px;

      span {
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--color-primary-dark);
      }
    }

    .muted-note {
      margin: 0;
      font-size: 0.8rem;
      font-style: italic;
      color: var(--color-text-muted);
    }
  `,
})
export class CustomerDashboard implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly statusTabs = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
  protected readonly selectedStatus = signal('ALL');
  protected readonly isLoading = signal(true);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  // Live bookings & wishlists
  protected readonly bookings = signal<LiveCustomerBooking[]>([]);
  protected readonly wishlists = signal<LiveWishlistItem[]>([]);

  // Live all-in-one catalog
  protected readonly exploreTab = signal<ExploreTab>('hotels');
  protected readonly exploreQuery = signal('');
  protected readonly hotels = signal<LiveHotelItem[]>([]);
  protected readonly tours = signal<LiveTourItem[]>([]);
  protected readonly guides = signal<LiveGuideItem[]>([]);
  protected readonly destinations = signal<LiveDestinationItem[]>([]);

  // Inline booking form states
  protected readonly activeRoomId = signal<number | null>(null);
  protected readonly hotelCheckIn = signal('2026-12-26');
  protected readonly hotelCheckOut = signal('2026-12-28');
  protected readonly hotelGuests = signal(2);

  protected readonly activeTourId = signal<number | null>(null);
  protected readonly tourDate = signal('2026-12-24');
  protected readonly tourGuests = signal(2);

  protected readonly activeGuideId = signal<number | null>(null);
  protected readonly guideDate = signal('2026-12-25');
  protected readonly guideGuests = signal(2);
  protected readonly isBooking = signal(false);

  // Review & history states
  protected readonly reviewingRef = signal<string | null>(null);
  protected readonly historyRef = signal<string | null>(null);
  protected readonly reviewRating = signal(5);
  protected readonly reviewComment = signal('');

  protected readonly filteredBookings = computed(() => {
    const status = this.selectedStatus();
    if (status === 'ALL') return this.bookings();
    return this.bookings().filter((b) => b.status === status);
  });

  protected readonly filteredHotels = computed(() => {
    const q = this.exploreQuery().trim().toLowerCase();
    if (!q) return this.hotels();
    return this.hotels().filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        h.destination.name.toLowerCase().includes(q) ||
        h.destination.district.toLowerCase().includes(q)
    );
  });

  protected readonly filteredTours = computed(() => {
    const q = this.exploreQuery().trim().toLowerCase();
    if (!q) return this.tours();
    return this.tours().filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.destination.name.toLowerCase().includes(q) ||
        t.destination.district.toLowerCase().includes(q) ||
        t.guide.user.fullName.toLowerCase().includes(q)
    );
  });

  protected readonly filteredGuides = computed(() => {
    const q = this.exploreQuery().trim().toLowerCase();
    if (!q) return this.guides();
    return this.guides().filter(
      (g) =>
        g.user.fullName.toLowerCase().includes(q) ||
        g.serviceArea.toLowerCase().includes(q) ||
        g.languages.some((l) => l.toLowerCase().includes(q))
    );
  });

  protected readonly filteredDestinations = computed(() => {
    const q = this.exploreQuery().trim().toLowerCase();
    if (!q) return this.destinations();
    return this.destinations().filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  });

  protected readonly confirmedCount = computed(
    () => this.bookings().filter((b) => b.status === 'CONFIRMED').length
  );
  protected readonly pendingCount = computed(
    () => this.bookings().filter((b) => b.status === 'PENDING').length
  );

  ngOnInit(): void {
    this.loadData();
    this.loadCatalog();
  }

  protected jumpToExplore(tab: ExploreTab): void {
    this.exploreTab.set(tab);
    document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected toggleHotelRoomForm(roomId: number): void {
    this.errorMessage.set(null);
    this.activeRoomId.set(this.activeRoomId() === roomId ? null : roomId);
  }

  protected bookHotelRoom(roomId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.isBooking.set(true);

    this.api
      .post<{ bookingReference: string }>('/hotel-bookings', {
        roomId,
        checkIn: this.hotelCheckIn(),
        checkOut: this.hotelCheckOut(),
        guests: this.hotelGuests(),
      })
      .subscribe({
        next: (res) => {
          this.isBooking.set(false);
          this.activeRoomId.set(null);
          this.toastMessage.set(
            `Hotel booking ${res.data.bookingReference} submitted (PENDING hotel confirmation)!`
          );
          this.loadData();
        },
        error: (err: HttpErrorResponse) => {
          this.isBooking.set(false);
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Unable to submit hotel booking.'
          );
        },
      });
  }

  protected bookTour(tourId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.isBooking.set(true);

    this.api
      .post<{ bookingReference: string }>('/tour-bookings', {
        tourId,
        tourDate: this.tourDate(),
        guestCount: this.tourGuests(),
      })
      .subscribe({
        next: (res) => {
          this.isBooking.set(false);
          this.activeTourId.set(null);
          this.toastMessage.set(
            `Tour booking ${res.data.bookingReference} submitted (PENDING guide confirmation)!`
          );
          this.loadData();
        },
        error: (err: HttpErrorResponse) => {
          this.isBooking.set(false);
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Unable to submit tour booking.'
          );
        },
      });
  }

  protected bookGuide(guideId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.isBooking.set(true);

    this.api
      .post<{ bookingReference: string }>('/guide-bookings', {
        guideId,
        bookingDate: this.guideDate(),
        guestCount: this.guideGuests(),
      })
      .subscribe({
        next: (res) => {
          this.isBooking.set(false);
          this.activeGuideId.set(null);
          this.toastMessage.set(
            `Guide booking ${res.data.bookingReference} submitted (PENDING guide confirmation)!`
          );
          this.loadData();
        },
        error: (err: HttpErrorResponse) => {
          this.isBooking.set(false);
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Unable to submit guide booking.'
          );
        },
      });
  }

  protected isWishlisted(destinationId: number): boolean {
    return this.wishlists().some((w) => w.destinationId === destinationId);
  }

  protected toggleWishlist(destinationId: number, name: string): void {
    if (this.isWishlisted(destinationId)) {
      this.api.delete(`/wishlists/${destinationId}`).subscribe({
        next: () => {
          this.wishlists.update((list) => list.filter((w) => w.destinationId !== destinationId));
          this.toastMessage.set(`Removed "${name}" from your wishlist.`);
        },
      });
    } else {
      this.api.post(`/wishlists/${destinationId}`, {}).subscribe({
        next: () => {
          this.toastMessage.set(`Saved "${name}" to your wishlist!`);
          this.loadData();
        },
      });
    }
  }

  protected toggleHistory(reference: string): void {
    this.historyRef.set(this.historyRef() === reference ? null : reference);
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

  protected loadCatalog(): void {
    this.api.get<LiveHotelItem[]>('/hotels', { limit: 50 }).subscribe({
      next: (res) => this.hotels.set(res.data ?? []),
    });
    this.api.get<LiveTourItem[]>('/tours', { limit: 50 }).subscribe({
      next: (res) => this.tours.set(res.data ?? []),
    });
    this.api.get<LiveGuideItem[]>('/guides', { limit: 50 }).subscribe({
      next: (res) => this.guides.set(res.data ?? []),
    });
    this.api.get<LiveDestinationItem[]>('/destinations', { limit: 50 }).subscribe({
      next: (res) => this.destinations.set(res.data ?? []),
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
