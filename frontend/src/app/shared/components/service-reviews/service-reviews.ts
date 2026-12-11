import { DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';

export interface PublicReviewDto {
  reviewId: number;
  serviceType: 'HOTEL' | 'TOUR' | 'GUIDE';
  serviceId: number;
  serviceName: string;
  bookingReference: string;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: string;
}

@Component({
  selector: 'app-service-reviews',
  imports: [DatePipe],
  template: `
    <div class="svc-reviews">
      @if (reviews().length > 0) {
        <div class="svc-reviews__head">
          <span class="svc-reviews__avg">
            &#9733; {{ averageRating() }} · {{ reviews().length }}
            {{ reviews().length === 1 ? 'verified review' : 'verified reviews' }}
          </span>
          @if (reviews().length > 1) {
            <button
              type="button"
              class="svc-reviews__toggle"
              (click)="expanded.set(!expanded())"
            >
              {{ expanded() ? 'Show less' : 'Read all' }}
            </button>
          }
        </div>

        <div class="svc-reviews__list">
          @for (rev of visibleReviews(); track rev.reviewId) {
            <div class="svc-review-item">
              <div class="svc-review-item__top">
                <strong>{{ rev.authorName }}</strong>
                <span class="svc-review-item__stars" [attr.aria-label]="rev.rating + ' out of 5 stars'">
                  {{ starsText(rev.rating) }}
                </span>
              </div>
              <p>"{{ rev.comment }}"</p>
              <small>Verified booking · {{ rev.createdAt | date: 'mediumDate' }}</small>
            </div>
          }
        </div>
      } @else {
        <p class="svc-reviews__empty">No verified reviews yet — be the first after your stay!</p>
      }
    </div>
  `,
  styles: `
    .svc-reviews {
      margin-top: 1rem;
      padding-top: 0.9rem;
      border-top: 1px solid var(--color-border);
    }

    .svc-reviews__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin-bottom: 0.6rem;
    }

    .svc-reviews__avg {
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--color-primary-dark);
    }

    .svc-reviews__toggle {
      border: none;
      background: transparent;
      color: var(--color-primary);
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      padding: 0;

      &:hover {
        text-decoration: underline;
      }
    }

    .svc-reviews__list {
      display: grid;
      gap: 0.55rem;
    }

    .svc-review-item {
      padding: 0.7rem 0.85rem;
      border-radius: 0.65rem;
      background: #f5f9f9;
      border: 1px solid #e3eeee;

      p {
        margin: 0.25rem 0;
        font-size: 0.84rem;
        color: var(--color-text);
        line-height: 1.5;
      }

      small {
        font-size: 0.72rem;
        color: var(--color-text-muted);
      }
    }

    .svc-review-item__top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;

      strong {
        font-size: 0.82rem;
        color: var(--color-primary-dark);
      }
    }

    .svc-review-item__stars {
      color: #d97706;
      font-size: 0.82rem;
      letter-spacing: 0.04em;
    }

    .svc-reviews__empty {
      margin: 0;
      font-size: 0.8rem;
      color: var(--color-text-muted);
      font-style: italic;
    }
  `,
})
export class ServiceReviews {
  readonly reviews = input<PublicReviewDto[]>([]);
  protected readonly expanded = signal(false);

  protected readonly averageRating = computed(() => {
    const list = this.reviews();
    if (list.length === 0) return '0.0';
    const avg = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
    return avg.toFixed(1);
  });

  protected readonly visibleReviews = computed(() =>
    this.expanded() ? this.reviews() : this.reviews().slice(0, 1)
  );

  protected starsText(rating: number): string {
    const clamped = Math.max(1, Math.min(5, Math.round(rating)));
    return '★'.repeat(clamped) + '☆'.repeat(5 - clamped);
  }
}
