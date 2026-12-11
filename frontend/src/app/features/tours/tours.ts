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

interface ApiTour {
  tourId: number;
  title: string;
  description: string;
  duration: string;
  price: string | number;
  capacity: number;
  meetingDetails?: string;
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

@Component({
  selector: 'app-tours',
  imports: [RouterLink, ServiceReviews, Pagination],
  template: `
    <section class="page-banner">
      <img
        src="/images/galle-fort.jpg"
        alt="Galle Dutch Fort and lighthouse overlooking turquoise ocean at sunset"
        class="page-banner__img"
      />
      <div class="page-banner__overlay"></div>
      <div class="container page-banner__content">
        <p class="page-banner__eyebrow">Approved Guided Experiences</p>
        <h1>Sri Lanka Tour Packages</h1>
        <p>Curated tours led by verified Sri Lankan local guides — submit a booking request online.</p>
      </div>
    </section>

    <section class="container page">
      @if (feedbackMessage()) {
        <div class="dash-toast" role="status">
          {{ feedbackMessage() }}
          <a routerLink="/dashboard/customer" style="margin-left: 0.75rem; font-weight: 700; color: #14532d">
            Track in Dashboard &rarr;
          </a>
        </div>
      }
      @if (errorMessage()) {
        <div class="error-banner" role="alert">{{ errorMessage() }}</div>
      }

      @if (isLoading()) {
        <p>Loading approved tour packages...</p>
      } @else {
        <div class="cards-grid">
          @for (tour of tours(); track tour.tourId) {
            <article class="listing-card">
              <div class="listing-card__media">
                <img
                  [src]="api.resolveImageUrl(tour.imageUrl || tour.destination.images[0]?.imageUrl, '/images/sigiriya.jpg')"
                  [alt]="tour.title"
                  loading="lazy"
                />
                <span class="listing-card__badge">{{ tour.duration }}</span>
              </div>
              <div class="listing-card__body">
                <p class="listing-card__meta">
                  {{ tour.destination.district }} District · Guide: {{ tour.guide.user.fullName }}
                </p>
                <h2>{{ tour.title }}</h2>
                <p class="listing-card__desc">{{ tour.description }}</p>
                <div class="listing-card__footer">
                  <strong>LKR {{ (+tour.price).toLocaleString() }} <small>/ person</small></strong>
                  <button
                    type="button"
                    class="btn btn--primary"
                    (click)="activeTourId.set(activeTourId() === tour.tourId ? null : tour.tourId)"
                  >
                    {{ activeTourId() === tour.tourId ? 'Close' : 'Book Tour' }}
                  </button>
                </div>

                @if (activeTourId() === tour.tourId) {
                  <form class="dash-inline-form" (submit)="submitTourBooking(tour.tourId, $event)">
                    @if (!auth.isAuthenticated()) {
                      <p>Please <a routerLink="/auth/login">sign in as a Customer</a> to book this tour.</p>
                    } @else if (auth.currentRole() !== 'CUSTOMER' && auth.currentRole() !== 'ADMIN') {
                      <p>Only Customer accounts can submit tour bookings.</p>
                    } @else {
                      <div class="dash-form-row">
                        <input
                          type="date"
                          [value]="tourDate()"
                          (input)="tourDate.set($any($event.target).value)"
                          required
                        />
                        <input
                          type="number"
                          min="1"
                          [max]="tour.capacity"
                          [value]="guestCount()"
                          (input)="guestCount.set(+$any($event.target).value)"
                          required
                        />
                      </div>
                      <button type="submit" class="dash-btn dash-btn--approve">
                        Submit Tour Request
                      </button>
                    }
                  </form>
                }

                <app-service-reviews [reviews]="reviewsForTour(tour.tourId)" />
              </div>
            </article>
          } @empty {
            <p>No approved tours are available yet.</p>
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
        max-width: 600px;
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

    .error-banner {
      padding: 0.85rem 1rem;
      border-radius: 0.75rem;
      background: #fee2e2;
      color: #991b1b;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 1.25rem;
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1.5rem;
    }

    .listing-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1rem;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .listing-card__media {
      position: relative;
      aspect-ratio: 4 / 3;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }

    .listing-card__badge {
      position: absolute;
      top: 0.75rem;
      left: 0.75rem;
      padding: 0.25rem 0.7rem;
      border-radius: 999px;
      background: rgba(10, 70, 77, 0.88);
      color: #ffffff;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .listing-card__body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      flex: 1;

      h2 {
        margin: 0.25rem 0 0.5rem;
        font-size: 1.15rem;
        color: var(--color-primary-dark);
      }
    }

    .listing-card__meta {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--color-primary);
    }

    .listing-card__desc {
      margin: 0 0 1rem;
      font-size: 0.92rem;
      color: var(--color-text-muted);
      flex: 1;
    }

    .listing-card__footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--color-border);

      strong {
        color: var(--color-primary-dark);

        small {
          font-weight: 400;
          color: var(--color-text-muted);
        }
      }
    }
  `,
})
export class Tours implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly tours = signal<ApiTour[]>([]);
  protected readonly tourReviews = signal<PublicReviewDto[]>([]);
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
  protected readonly activeTourId = signal<number | null>(null);
  protected readonly tourDate = signal('2026-12-24');
  protected readonly guestCount = signal(2);
  protected readonly feedbackMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadTours();

    this.api.get<PublicReviewDto[]>('/reviews', { serviceType: 'TOUR' }).subscribe({
      next: (res) => this.tourReviews.set(res.data ?? []),
    });
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadTours();
  }

  protected onLimitChange(nextLimit: number): void {
    this.limit.set(nextLimit);
    this.page.set(1);
    this.loadTours();
  }

  private loadTours(): void {
    this.isLoading.set(true);
    this.api.get<ApiTour[]>('/tours', { page: this.page(), limit: this.limit() }).subscribe({
      next: (res) => {
        this.tours.set(res.data ?? []);
        if (res.meta) {
          this.meta.set(res.meta as PaginationMeta);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Could not load tour packages from the backend API.');
      },
    });
  }

  protected reviewsForTour(tourId: number): PublicReviewDto[] {
    return this.tourReviews().filter((r) => r.serviceId === tourId);
  }

  protected submitTourBooking(tourId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.feedbackMessage.set(null);

    this.api
      .post<{ bookingReference: string }>('/tour-bookings', {
        tourId,
        tourDate: this.tourDate(),
        guestCount: this.guestCount(),
      })
      .subscribe({
        next: (res) => {
          this.activeTourId.set(null);
          this.feedbackMessage.set(
            `Tour booking ${res.data.bookingReference} submitted with PENDING status!`
          );
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Unable to submit tour booking.'
          );
        },
      });
  }
}
