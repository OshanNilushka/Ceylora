import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { BookingTimeline } from '../../../shared/components/booking-timeline/booking-timeline';
import {
  ImageUpload,
  type ImagePresetOption,
} from '../../../shared/components/image-upload/image-upload';

interface AdminDashboardPayload {
  summary: {
    totalUsers: number;
    totalDestinations: number;
    pendingListings: number;
    pendingReviews: number;
    totalBookings: number;
  };
  users: {
    userId: number;
    fullName: string;
    email: string;
    role: string;
    accountStatus: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
  }[];
  destinations: {
    destinationId: number;
    name: string;
    district: string;
    category: string;
    status: string;
    images: { imageUrl: string; altText?: string }[];
  }[];
  listings: {
    id: number;
    listingType: 'HOTEL' | 'TOUR' | 'GUIDE';
    title: string;
    providerName: string;
    district: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    imageUrl: string;
  }[];
  reviews: {
    reviewId: number;
    bookingReference: string;
    rating: number;
    comment: string;
    moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    customer: { fullName: string };
  }[];
  recentBookings: {
    bookingReference: string;
    serviceType: string;
    title: string;
    customerName: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [StatusBadge, BookingTimeline, ImageUpload, DatePipe],
  template: `
    <section id="overview" class="dash-hero">
      <img
        src="/images/hero-sri-lanka.jpg"
        alt="Golden-hour panoramic view of Sri Lanka hills and coast"
        class="dash-hero__bg"
      />
      <div class="dash-hero__scrim"></div>
      <div class="dash-hero__content">
        <p class="dash-hero__eyebrow">Administrator Command Centre · RBAC Protected</p>
        <h1>Platform Governance &amp; Approvals</h1>
        <p>
          Welcome, {{ auth.currentUser()?.fullName || 'Administrator' }}. Approve hotels, tours, and
          guides before public display, manage users, moderate reviews, and monitor all bookings.
        </p>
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

    @if (data(); as d) {
      <section class="kpi-grid">
        <div class="kpi-card">
          <span>Registered Users</span>
          <strong>{{ d.summary.totalUsers }}</strong>
          <small>All 4 RBAC roles</small>
        </div>
        <div class="kpi-card">
          <span>Pending Approvals</span>
          <strong>{{ d.summary.pendingListings }}</strong>
          <small>Hotels, tours &amp; guides</small>
        </div>
        <div class="kpi-card">
          <span>Platform Bookings</span>
          <strong>{{ d.summary.totalBookings }}</strong>
          <small>Live reservations</small>
        </div>
        <div class="kpi-card">
          <span>Reviews to Moderate</span>
          <strong>{{ d.summary.pendingReviews }}</strong>
          <small>Published destinations: {{ d.summary.totalDestinations }}</small>
        </div>
      </section>

      <section id="approvals" class="dash-panel">
        <div class="dash-panel__head">
          <h2>Provider Listing Approvals (Hotels, Tours &amp; Guides)</h2>
        </div>

        <div class="booking-list">
          @for (item of d.listings; track item.listingType + '-' + item.id) {
            <article class="booking-row">
              <img [src]="api.resolveImageUrl(item.imageUrl, '/images/boutique-hotel.jpg')" [alt]="item.title" class="booking-row__thumb" />
              <div class="booking-row__info">
                <span class="booking-row__ref">
                  {{ item.listingType }} · Provider: {{ item.providerName }}
                </span>
                <h3>{{ item.title }}</h3>
                <p>{{ item.district }}</p>
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="item.status" />
                <div class="dash-btn-row">
                  @if (item.status !== 'APPROVED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateListing(item.id, item.listingType, 'APPROVED')"
                    >
                      Approve
                    </button>
                  }
                  @if (item.status !== 'REJECTED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateListing(item.id, item.listingType, 'REJECTED')"
                    >
                      Reject
                    </button>
                  }
                </div>
              </div>
            </article>
          }
        </div>
      </section>

      <section id="bookings" class="dash-panel">
        <div class="dash-panel__head">
          <h2>Platform Bookings Monitor</h2>
        </div>

        <div class="booking-list">
          @for (b of d.recentBookings; track b.bookingReference) {
            <article class="booking-row" style="grid-template-columns: 1fr auto">
              <div class="booking-row__info">
                <span class="booking-row__ref">
                  {{ b.bookingReference }} · {{ b.serviceType }} · Customer: {{ b.customerName }}
                </span>
                <h3>{{ b.title }}</h3>
                <p>Created: {{ b.createdAt | date: 'medium' }}</p>
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="b.status" />
                <strong>LKR {{ b.totalAmount.toLocaleString() }}</strong>
                <button
                  type="button"
                  class="dash-btn"
                  (click)="historyRef.set(historyRef() === b.bookingReference ? null : b.bookingReference)"
                >
                  {{ historyRef() === b.bookingReference ? 'Hide History' : 'History' }}
                </button>
              </div>
            </article>
            @if (historyRef() === b.bookingReference) {
              <app-booking-timeline [bookingReference]="b.bookingReference" />
            }
          } @empty {
            <p>No platform bookings recorded yet.</p>
          }
        </div>
      </section>

      <section id="users" class="dash-panel">
        <div class="dash-panel__head">
          <h2>User Account Management</h2>
        </div>

        <div class="booking-list">
          @for (u of d.users; track u.userId) {
            <article class="booking-row" style="grid-template-columns: 1fr auto">
              <div class="booking-row__info">
                <span class="booking-row__ref">{{ u.role }}</span>
                <h3>{{ u.fullName }}</h3>
                <p>{{ u.email }}</p>
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="u.accountStatus" />
                @if (u.userId !== auth.currentUser()?.userId) {
                  <button
                    type="button"
                    class="dash-btn"
                    [class.dash-btn--danger]="u.accountStatus === 'ACTIVE'"
                    [class.dash-btn--approve]="u.accountStatus !== 'ACTIVE'"
                    (click)="toggleUserStatus(u.userId, u.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')"
                  >
                    {{ u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate' }}
                  </button>
                }
              </div>
            </article>
          }
        </div>
      </section>

      <section id="reviews" class="dash-panel">
        <div class="dash-panel__head">
          <h2>Review Moderation Queue</h2>
        </div>

        <div class="booking-list">
          @for (rev of d.reviews; track rev.reviewId) {
            <article class="booking-row" style="grid-template-columns: 1fr auto">
              <div class="booking-row__info">
                <span class="booking-row__ref">
                  ★ {{ rev.rating }}/5 · {{ rev.customer.fullName }} · {{ rev.bookingReference }}
                </span>
                <p>"{{ rev.comment }}"</p>
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="rev.moderationStatus" />
                <div class="dash-btn-row">
                  @if (rev.moderationStatus !== 'APPROVED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateReview(rev.reviewId, 'APPROVED')"
                    >
                      Approve
                    </button>
                  }
                  @if (rev.moderationStatus !== 'REJECTED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateReview(rev.reviewId, 'REJECTED')"
                    >
                      Reject
                    </button>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <p>No reviews submitted yet.</p>
          }
        </div>
      </section>

      <section id="destinations" class="dash-panel">
        <div class="dash-panel__head">
          <h2>Curated Sri Lankan Destinations</h2>
          <button
            type="button"
            class="btn btn--primary"
            (click)="showAddDest.set(!showAddDest())"
          >
            {{ showAddDest() ? 'Close Form' : '+ Add Destination' }}
          </button>
        </div>

        @if (showAddDest()) {
          <form class="dash-inline-form" style="margin-bottom: 1.25rem" (submit)="createDestination($event)">
            <div class="dash-form-row">
              <input
                type="text"
                placeholder="Destination Name (e.g., Nuwara Eliya Tea Hills)"
                [value]="newDestName()"
                (input)="newDestName.set($any($event.target).value)"
                required
              />
              <input
                type="text"
                placeholder="District (e.g., Nuwara Eliya)"
                [value]="newDestDistrict()"
                (input)="newDestDistrict.set($any($event.target).value)"
                required
              />
              <select
                [value]="newDestCategory()"
                (change)="newDestCategory.set($any($event.target).value)"
              >
                <option value="Cultural & Historical">Cultural &amp; Historical</option>
                <option value="Hill Country">Hill Country</option>
                <option value="Beach">Beach</option>
                <option value="Wildlife">Wildlife</option>
                <option value="Adventure">Adventure</option>
              </select>
            </div>
            <div class="dash-form-row">
              <input
                type="number"
                step="0.0001"
                placeholder="Latitude for Map (optional, e.g. 6.9497)"
                [value]="newDestLat()"
                (input)="newDestLat.set($any($event.target).value)"
              />
              <input
                type="number"
                step="0.0001"
                placeholder="Longitude for Map (optional, e.g. 80.7891)"
                [value]="newDestLng()"
                (input)="newDestLng.set($any($event.target).value)"
              />
            </div>
            <app-image-upload
              label="Destination Cover Photo"
              [value]="newDestImage()"
              fallbackImage="/images/nuwara-eliya-tea.jpg"
              [presets]="destinationPresets"
              (valueChange)="newDestImage.set($event)"
            />
            <textarea
              rows="2"
              placeholder="Write a compelling destination overview (minimum 10 characters)..."
              [value]="newDestDescription()"
              (input)="newDestDescription.set($any($event.target).value)"
              minlength="10"
              required
            ></textarea>
            <div class="dash-btn-row">
              <button type="submit" class="dash-btn dash-btn--approve">Publish Destination</button>
              <button type="button" class="dash-btn" (click)="showAddDest.set(false)">Cancel</button>
            </div>
          </form>
        }

        <div class="dash-photo-grid">
          @for (dest of d.destinations; track dest.destinationId) {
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
                <div class="dash-card__footer">
                  <app-status-badge [status]="dest.status" />
                  <div class="dash-btn-row">
                    <button
                      type="button"
                      class="dash-btn"
                      (click)="toggleDestinationStatus(dest.destinationId, dest.status)"
                    >
                      {{ dest.status === 'PUBLISHED' ? 'Archive' : 'Publish' }}
                    </button>
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="deleteDestination(dest.destinationId, dest.name)"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </article>
          }
        </div>
      </section>

      <section class="dash-panel">
        <div class="dash-panel__head">
          <h2>Platform Visual Media Library</h2>
        </div>
        <div class="dash-gallery-strip">
          @for (media of mediaLibrary; track media.title) {
            <div class="dash-photo-tile">
              <img [src]="media.imageUrl" [alt]="media.title" loading="lazy" />
              <div class="dash-photo-tile__scrim"></div>
              <div class="dash-photo-tile__body">
                <span>{{ media.category }}</span>
                <strong>{{ media.title }}</strong>
                <small>Verified Platform Asset</small>
              </div>
            </div>
          }
        </div>
      </section>
    } @else {
      <p>Loading administrator dashboard...</p>
    }
  `,
})
export class AdminDashboard implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly destinationPresets: ImagePresetOption[] = [
    { label: 'Kandy Temple & Lake', url: '/images/kandy-temple-lake.jpg' },
    { label: 'Nuwara Eliya Tea Hills', url: '/images/nuwara-eliya-tea.jpg' },
    { label: 'Sigiriya Sunrise', url: '/images/sigiriya.jpg' },
    { label: 'Ella Nine Arches', url: '/images/ella-nine-arches.jpg' },
    { label: 'Mirissa Sunset Beach', url: '/images/mirissa-beach.jpg' },
    { label: 'Yala Wildlife Safari', url: '/images/yala-safari.jpg' },
    { label: 'Galle Dutch Fort', url: '/images/galle-fort.jpg' },
  ];

  protected readonly data = signal<AdminDashboardPayload | null>(null);
  protected readonly mediaLibrary = [
    { title: 'Kandy Sacred Temple & Lake', category: 'Cultural', imageUrl: '/images/kandy-temple-lake.jpg' },
    { title: 'Nuwara Eliya Tea Estates', category: 'Hill Country', imageUrl: '/images/nuwara-eliya-tea.jpg' },
    { title: 'Luxury Villa Suite', category: 'Hospitality', imageUrl: '/images/luxury-villa-suite.jpg' },
    { title: 'Sri Lankan Veranda Cuisine', category: 'Experience', imageUrl: '/images/sri-lankan-cuisine.jpg' },
    { title: 'Aerial Coastline & Boats', category: 'Hero Media', imageUrl: '/images/aerial-sri-lanka-coast.jpg' },
    { title: 'Boutique Eco-Resort Pool', category: 'Accommodation', imageUrl: '/images/boutique-hotel.jpg' },
  ];
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly historyRef = signal<string | null>(null);

  protected readonly showAddDest = signal(false);
  protected readonly newDestName = signal('');
  protected readonly newDestDistrict = signal('');
  protected readonly newDestCategory = signal('Hill Country');
  protected readonly newDestImage = signal('/images/nuwara-eliya-tea.jpg');
  protected readonly newDestLat = signal('');
  protected readonly newDestLng = signal('');
  protected readonly newDestDescription = signal('');

  ngOnInit(): void {
    this.loadDashboard();
  }

  protected createDestination(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    const lat = this.newDestLat().trim() ? Number(this.newDestLat()) : undefined;
    const lng = this.newDestLng().trim() ? Number(this.newDestLng()) : undefined;

    this.api
      .post('/destinations', {
        name: this.newDestName(),
        district: this.newDestDistrict(),
        category: this.newDestCategory(),
        description: this.newDestDescription(),
        imageUrl: this.newDestImage(),
        ...(lat !== undefined && Number.isFinite(lat) ? { latitude: lat } : {}),
        ...(lng !== undefined && Number.isFinite(lng) ? { longitude: lng } : {}),
        status: 'PUBLISHED',
      })
      .subscribe({
        next: (res) => {
          this.showAddDest.set(false);
          this.newDestName.set('');
          this.newDestDistrict.set('');
          this.newDestLat.set('');
          this.newDestLng.set('');
          this.newDestDescription.set('');
          this.toastMessage.set(res.message);
          this.loadDashboard();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not create destination.'
          );
        },
      });
  }

  protected toggleDestinationStatus(destinationId: number, currentStatus: string): void {
    const nextStatus = currentStatus === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    this.errorMessage.set(null);
    this.api.patch(`/destinations/${destinationId}`, { status: nextStatus }).subscribe({
      next: () => {
        this.toastMessage.set(`Destination #${destinationId} updated to ${nextStatus}.`);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update destination.'
        );
      },
    });
  }

  protected deleteDestination(destinationId: number, name: string): void {
    this.errorMessage.set(null);
    this.api.delete(`/destinations/${destinationId}`).subscribe({
      next: () => {
        this.toastMessage.set(`Destination "${name}" deleted.`);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not delete destination.'
        );
      },
    });
  }

  protected moderateListing(
    id: number,
    listingType: 'HOTEL' | 'TOUR' | 'GUIDE',
    status: 'APPROVED' | 'REJECTED'
  ): void {
    this.errorMessage.set(null);
    this.api.patch(`/admin/listings/${id}/approval`, { listingType, status }).subscribe({
      next: (res) => {
        this.toastMessage.set(res.message);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update listing status.'
        );
      },
    });
  }

  protected moderateReview(reviewId: number, status: 'APPROVED' | 'REJECTED'): void {
    this.api.patch(`/admin/reviews/${reviewId}/moderation`, { status }).subscribe({
      next: (res) => {
        this.toastMessage.set(res.message);
        this.loadDashboard();
      },
    });
  }

  protected toggleUserStatus(userId: number, accountStatus: 'ACTIVE' | 'SUSPENDED'): void {
    this.api.patch(`/admin/users/${userId}/status`, { accountStatus }).subscribe({
      next: (res) => {
        this.toastMessage.set(res.message);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update user status.'
        );
      },
    });
  }

  private loadDashboard(): void {
    this.api.get<AdminDashboardPayload>('/admin/dashboard').subscribe({
      next: (res) => this.data.set(res.data),
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ??
            'Could not load administrator dashboard.'
        );
      },
    });
  }
}
