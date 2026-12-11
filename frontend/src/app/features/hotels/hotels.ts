import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import {
  ServiceReviews,
  type PublicReviewDto,
} from '../../shared/components/service-reviews/service-reviews';
import { Pagination, type PaginationMeta } from '../../shared/components/pagination/pagination';

interface ApiRoom {
  roomId: number;
  roomType: string;
  capacity: number;
  pricePerNight: string | number;
  facilities: string[];
  activeStatus: boolean;
}

interface ApiHotel {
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
  rooms: ApiRoom[];
}

@Component({
  selector: 'app-hotels',
  imports: [RouterLink, ServiceReviews, Pagination],
  template: `
    <section class="page-banner">
      <img
        src="/images/boutique-hotel.jpg"
        alt="Luxury Sri Lankan eco-resort villas and turquoise infinity pool overlooking tea hills"
        class="page-banner__img"
      />
      <div class="page-banner__overlay"></div>
      <div class="container page-banner__content">
        <p class="page-banner__eyebrow">Admin-Approved Accommodation</p>
        <h1>Hotels &amp; Boutique Stays</h1>
        <p>Search approved Sri Lankan hotels (try "Ella" or "Galle") and submit room booking requests.</p>
      </div>
    </section>

    <section class="container page">
      <form class="search-bar" (submit)="onSearch($event)">
        <input
          type="search"
          placeholder="Search hotels by destination, district, or name (e.g. Ella, Galle)..."
          [value]="searchQuery()"
          (input)="searchQuery.set($any($event.target).value)"
          aria-label="Search approved hotels"
        />
        <button type="submit" class="btn btn--primary">Search</button>
      </form>

      @if (feedbackMessage()) {
        <div class="dash-toast" role="status">
          {{ feedbackMessage() }}
          <a routerLink="/dashboard/customer" class="toast-link">View in My Dashboard &rarr;</a>
        </div>
      }

      @if (errorMessage()) {
        <div class="error-banner" role="alert">{{ errorMessage() }}</div>
      }

      @if (isLoading()) {
        <p class="muted">Loading approved Sri Lankan hotels...</p>
      } @else {
        <div class="hotels-stack">
          @for (hotel of hotels(); track hotel.hotelId) {
            <article class="hotel-block">
              <div class="hotel-block__media">
                <img
                  [src]="api.resolveImageUrl(hotel.imageUrl || hotel.destination.images[0]?.imageUrl, '/images/boutique-hotel.jpg')"
                  [alt]="hotel.name"
                  loading="lazy"
                />
                <span class="hotel-block__badge">Approved Stay</span>
              </div>

              <div class="hotel-block__body">
                <p class="hotel-block__meta">
                  {{ hotel.destination.name }} · {{ hotel.destination.district }} District · {{ hotel.address }}
                </p>
                <h2>{{ hotel.name }}</h2>
                <p class="hotel-block__desc">{{ hotel.description }}</p>

                <div class="rooms-list">
                  @for (room of hotel.rooms; track room.roomId) {
                    <div class="room-row">
                      <div>
                        <strong>{{ room.roomType }}</strong>
                        <p>Up to {{ room.capacity }} guests · {{ room.facilities.join(' · ') }}</p>
                      </div>
                      <div class="room-row__action">
                        <span class="room-price">LKR {{ (+room.pricePerNight).toLocaleString() }} / night</span>
                        <button
                          type="button"
                          class="btn btn--primary"
                          (click)="selectRoom(room.roomId)"
                        >
                          {{ activeRoomId() === room.roomId ? 'Close' : 'Request Booking' }}
                        </button>
                      </div>
                    </div>

                    @if (activeRoomId() === room.roomId) {
                      <form class="dash-inline-form" (submit)="submitHotelBooking(room.roomId, $event)">
                        @if (!auth.isAuthenticated()) {
                          <p class="muted">
                            Please <a routerLink="/auth/login">sign in as a Customer</a> to submit a
                            booking request.
                          </p>
                        } @else if (auth.currentRole() !== 'CUSTOMER' && auth.currentRole() !== 'ADMIN') {
                          <p class="muted">
                            Only Customer accounts can submit hotel booking requests (current role:
                            {{ auth.currentRole() }}).
                          </p>
                        } @else {
                          <div class="dash-form-row">
                            <label>
                              <small>Check-in</small>
                              <input
                                type="date"
                                [value]="checkIn()"
                                (input)="checkIn.set($any($event.target).value)"
                                required
                              />
                            </label>
                            <label>
                              <small>Check-out</small>
                              <input
                                type="date"
                                [value]="checkOut()"
                                (input)="checkOut.set($any($event.target).value)"
                                required
                              />
                            </label>
                            <label>
                              <small>Guests (max {{ room.capacity }})</small>
                              <input
                                type="number"
                                min="1"
                                [max]="room.capacity"
                                [value]="guests()"
                                (input)="guests.set(+$any($event.target).value)"
                                required
                              />
                            </label>
                          </div>
                          <div class="dash-btn-row">
                            <button
                              type="submit"
                              class="dash-btn dash-btn--approve"
                              [disabled]="isSubmitting()"
                            >
                              {{ isSubmitting() ? 'Submitting...' : 'Submit Pending Booking Request' }}
                            </button>
                          </div>
                        }
                      </form>
                    }
                  }
                </div>

                <app-service-reviews [reviews]="reviewsForHotel(hotel.hotelId)" />
              </div>
            </article>
          } @empty {
            <p class="muted">No approved hotels matched your search.</p>
          }
        </div>

        <app-pagination
          [page]="meta().page"
          [limit]="meta().limit"
          [total]="meta().total"
          [totalPages]="meta().totalPages"
          [hasPrev]="meta().hasPrev"
          [hasNext]="meta().hasNext"
          [pageSizeOptions]="[2, 6, 12]"
          (pageChange)="onPageChange($event)"
          (limitChange)="onLimitChange($event)"
        />
      }
    </section>
  `,
  styles: `
    .page-banner {
      position: relative;
      min-height: 270px;
      display: flex;
      align-items: flex-end;
      color: #ffffff;
      overflow: hidden;
      padding-block: 2.5rem;
    }

    .page-banner__img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .page-banner__overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(7, 45, 50, 0.88), rgba(7, 45, 50, 0.3));
    }

    .page-banner__content {
      position: relative;
      z-index: 1;

      h1 {
        margin: 0.25rem 0 0.5rem;
        font-size: clamp(1.85rem, 3.5vw, 2.75rem);
      }

      p {
        margin: 0;
        max-width: 620px;
        opacity: 0.92;
      }
    }

    .page-banner__eyebrow {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--color-gold);
    }

    .search-bar {
      display: flex;
      gap: 0.75rem;
      margin-bottom: 1.75rem;
      max-width: 640px;

      input {
        flex: 1;
        padding: 0.75rem 1rem;
        border-radius: 999px;
        border: 1px solid var(--color-border);
        background: #ffffff;
        font-size: 0.94rem;
      }
    }

    .error-banner {
      padding: 0.85rem 1rem;
      border-radius: 0.75rem;
      background: #fee2e2;
      color: #991b1b;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 1.25rem;
    }

    .toast-link {
      margin-left: 0.75rem;
      color: #14532d;
      font-weight: 700;
    }

    .hotels-stack {
      display: grid;
      gap: 1.75rem;
    }

    .hotel-block {
      display: grid;
      grid-template-columns: 340px 1fr;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.1rem;
      overflow: hidden;
      box-shadow: 0 10px 28px rgba(7, 47, 52, 0.06);
    }

    .hotel-block__media {
      position: relative;
      min-height: 260px;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }

    .hotel-block__badge {
      position: absolute;
      top: 0.85rem;
      left: 0.85rem;
      padding: 0.25rem 0.7rem;
      border-radius: 999px;
      background: rgba(6, 35, 40, 0.85);
      color: var(--color-gold);
      font-size: 0.72rem;
      font-weight: 700;
    }

    .hotel-block__body {
      padding: 1.5rem;

      h2 {
        margin: 0.25rem 0 0.5rem;
        color: var(--color-primary-dark);
      }
    }

    .hotel-block__meta {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--color-primary);
    }

    .hotel-block__desc {
      margin: 0 0 1.15rem;
      color: var(--color-text-muted);
      font-size: 0.92rem;
    }

    .rooms-list {
      display: grid;
      gap: 0.75rem;
    }

    .room-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      padding: 0.9rem 1rem;
      border-radius: 0.75rem;
      background: #f6f9f9;
      border: 1px solid var(--color-border);

      p {
        margin: 0.2rem 0 0;
        font-size: 0.8rem;
        color: var(--color-text-muted);
      }
    }

    .room-row__action {
      display: flex;
      align-items: center;
      gap: 0.9rem;
    }

    .room-price {
      font-weight: 700;
      color: var(--color-primary-dark);
      font-size: 0.92rem;
    }

    .muted {
      color: var(--color-text-muted);
    }

    @media (max-width: 860px) {
      .hotel-block {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Hotels implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly hotels = signal<ApiHotel[]>([]);
  protected readonly hotelReviews = signal<PublicReviewDto[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly page = signal(1);
  protected readonly limit = signal(6);
  protected readonly meta = signal<PaginationMeta>({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  protected readonly isLoading = signal(true);
  protected readonly activeRoomId = signal<number | null>(null);
  protected readonly checkIn = signal('2026-12-26');
  protected readonly checkOut = signal('2026-12-28');
  protected readonly guests = signal(2);
  protected readonly isSubmitting = signal(false);
  protected readonly feedbackMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadHotels();
    this.api.get<PublicReviewDto[]>('/reviews', { serviceType: 'HOTEL' }).subscribe({
      next: (res) => this.hotelReviews.set(res.data ?? []),
    });
  }

  protected reviewsForHotel(hotelId: number): PublicReviewDto[] {
    return this.hotelReviews().filter((r) => r.serviceId === hotelId);
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    this.page.set(1);
    this.loadHotels();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadHotels();
  }

  protected onLimitChange(nextLimit: number): void {
    this.limit.set(nextLimit);
    this.page.set(1);
    this.loadHotels();
  }

  protected selectRoom(roomId: number): void {
    this.errorMessage.set(null);
    this.activeRoomId.set(this.activeRoomId() === roomId ? null : roomId);
  }

  protected submitHotelBooking(roomId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.feedbackMessage.set(null);
    this.isSubmitting.set(true);

    this.api
      .post<{ bookingReference: string }>('/hotel-bookings', {
        roomId,
        checkIn: this.checkIn(),
        checkOut: this.checkOut(),
        guests: this.guests(),
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          this.activeRoomId.set(null);
          this.feedbackMessage.set(
            `Booking request ${res.data.bookingReference} submitted with PENDING status!`
          );
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Unable to submit booking.'
          );
        },
      });
  }

  private loadHotels(): void {
    this.isLoading.set(true);
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    const q = this.searchQuery().trim();
    if (q) params['q'] = q;

    this.api.get<ApiHotel[]>('/hotels', params).subscribe({
      next: (res) => {
        this.hotels.set(res.data ?? []);
        if (res.meta) {
          this.meta.set(res.meta as PaginationMeta);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Could not load hotels. Make sure the backend API is running on port 5000.');
      },
    });
  }
}
