import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { BookingTimeline } from '../../../shared/components/booking-timeline/booking-timeline';
import {
  ImageUpload,
  type ImagePresetOption,
} from '../../../shared/components/image-upload/image-upload';

interface AdminUserRow {
  userId: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: 'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN';
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'PENDING';
  createdAt: string;
  stats?: {
    hotelsCount: number;
    bookingsCount: number;
    reviewsCount: number;
    toursCount: number;
    guideApprovalStatus: string | null;
  };
}

interface AdminDashboardPayload {
  summary: {
    totalUsers: number;
    totalDestinations: number;
    pendingListings: number;
    pendingReviews: number;
    totalBookings: number;
  };
  users: AdminUserRow[];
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
          <div>
            <h2>Provider Listing Approvals (Hotels, Tours &amp; Guides)</h2>
            <p class="admin-subhint">
              Review pending provider submissions before they go live, or revoke/re-approve existing listings.
            </p>
          </div>
          <div class="dash-tabs" role="tablist" aria-label="Filter listing approvals">
            @for (tab of moderationTabs; track tab) {
              <button
                type="button"
                [class.active]="listingFilter() === tab"
                (click)="listingFilter.set(tab)"
              >
                {{ tab }} ({{ countListingsByStatus(tab) }})
              </button>
            }
          </div>
        </div>

        <div class="booking-list">
          @for (item of filteredListings(); track item.listingType + '-' + item.id) {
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
                  @if (item.status === 'PENDING') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateListing(item.id, item.listingType, 'APPROVED')"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateListing(item.id, item.listingType, 'REJECTED')"
                    >
                      Reject
                    </button>
                  } @else if (item.status === 'APPROVED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateListing(item.id, item.listingType, 'REJECTED')"
                    >
                      Revoke Approval
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateListing(item.id, item.listingType, 'APPROVED')"
                    >
                      Re-Approve
                    </button>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <p>No provider listings in this status queue.</p>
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
          <div>
            <h2>Manage Hotel Owners, Customers &amp; Local Guides</h2>
            <p class="admin-subhint">
              Filter by role, create accounts, edit details/roles, reset passwords, suspend/activate,
              or remove inactive accounts.
            </p>
          </div>
          <div class="admin-user-tools">
            <input
              type="search"
              class="admin-search"
              placeholder="Search name, email, or phone..."
              [value]="userSearch()"
              (input)="userSearch.set($any($event.target).value)"
              aria-label="Search users"
            />
            <button
              type="button"
              class="btn btn--primary"
              (click)="showAddUser.set(!showAddUser()); editingUserId.set(null)"
            >
              {{ showAddUser() ? 'Close Form' : '+ Add User' }}
            </button>
          </div>
        </div>

        <div class="dash-tabs" style="margin-bottom: 1rem" role="tablist" aria-label="Filter users by role">
          <button
            type="button"
            [class.active]="selectedUserRole() === 'ALL'"
            (click)="selectedUserRole.set('ALL')"
          >
            All ({{ d.users.length }})
          </button>
          <button
            type="button"
            [class.active]="selectedUserRole() === 'HOTEL_OWNER'"
            (click)="selectedUserRole.set('HOTEL_OWNER')"
          >
            Hotel Owners ({{ countUsersByRole('HOTEL_OWNER') }})
          </button>
          <button
            type="button"
            [class.active]="selectedUserRole() === 'CUSTOMER'"
            (click)="selectedUserRole.set('CUSTOMER')"
          >
            Customers ({{ countUsersByRole('CUSTOMER') }})
          </button>
          <button
            type="button"
            [class.active]="selectedUserRole() === 'GUIDE'"
            (click)="selectedUserRole.set('GUIDE')"
          >
            Local Guides ({{ countUsersByRole('GUIDE') }})
          </button>
          <button
            type="button"
            [class.active]="selectedUserRole() === 'ADMIN'"
            (click)="selectedUserRole.set('ADMIN')"
          >
            Admins ({{ countUsersByRole('ADMIN') }})
          </button>
        </div>

        @if (showAddUser()) {
          <form class="dash-inline-form" style="margin-bottom: 1.25rem" (submit)="createUser($event)">
            <div class="dash-form-row">
              <label class="admin-field">
                <span>Full Name *</span>
                <input
                  type="text"
                  placeholder="e.g., Nimal Perera"
                  [value]="newUserFullName()"
                  (input)="newUserFullName.set($any($event.target).value)"
                  minlength="2"
                  required
                />
              </label>
              <label class="admin-field">
                <span>Email Address *</span>
                <input
                  type="email"
                  placeholder="e.g., owner2@ceylora.lk"
                  [value]="newUserEmail()"
                  (input)="newUserEmail.set($any($event.target).value)"
                  required
                />
              </label>
              <label class="admin-field">
                <span>Phone (optional)</span>
                <input
                  type="text"
                  placeholder="+94 77 123 4567"
                  [value]="newUserPhone()"
                  (input)="newUserPhone.set($any($event.target).value)"
                />
              </label>
            </div>
            <div class="dash-form-row">
              <label class="admin-field">
                <span>Role *</span>
                <select
                  [value]="newUserRole()"
                  (change)="newUserRole.set($any($event.target).value)"
                >
                  <option value="CUSTOMER">Customer / Tourist</option>
                  <option value="HOTEL_OWNER">Hotel Owner</option>
                  <option value="GUIDE">Local Tour Guide</option>
                  <option value="ADMIN">Administrator</option>
                </select>
              </label>
              <label class="admin-field">
                <span>Initial Password * (min 8 chars, letters + numbers)</span>
                <input
                  type="password"
                  placeholder="e.g., Ceylora123!"
                  [value]="newUserPassword()"
                  (input)="newUserPassword.set($any($event.target).value)"
                  minlength="8"
                  required
                />
              </label>
            </div>
            <div class="dash-btn-row">
              <button type="submit" class="dash-btn dash-btn--approve">Create User Account</button>
              <button type="button" class="dash-btn" (click)="showAddUser.set(false)">Cancel</button>
            </div>
          </form>
        }

        <div class="booking-list">
          @for (u of filteredUsers(); track u.userId) {
            <article class="booking-row" style="grid-template-columns: 1fr auto">
              <div class="booking-row__info">
                <span class="booking-row__ref">
                  {{ formatRole(u.role) }}
                  @if (u.userId === auth.currentUser()?.userId) {
                    · (You)
                  }
                  · Joined {{ u.createdAt | date: 'mediumDate' }}
                </span>
                <h3>{{ u.fullName }}</h3>
                <p>
                  {{ u.email }}
                  @if (u.phone) {
                    · {{ u.phone }}
                  }
                </p>
                @if (u.stats; as s) {
                  <p class="user-stats-line">
                    @if (u.role === 'HOTEL_OWNER') {
                      Hotels Owned: <strong>{{ s.hotelsCount }}</strong>
                    } @else if (u.role === 'GUIDE') {
                      Tour Packages: <strong>{{ s.toursCount }}</strong> · Guide Profile:
                      <strong>{{ s.guideApprovalStatus || 'Not Submitted' }}</strong>
                    } @else if (u.role === 'CUSTOMER') {
                      Bookings: <strong>{{ s.bookingsCount }}</strong> · Reviews:
                      <strong>{{ s.reviewsCount }}</strong>
                    } @else {
                      Platform Administrator
                    }
                  </p>
                }
              </div>
              <div class="booking-row__side">
                <app-status-badge [status]="u.accountStatus" />
                <div class="dash-btn-row">
                  <button type="button" class="dash-btn" (click)="startEditUser(u)">
                    {{ editingUserId() === u.userId ? 'Close' : 'Edit' }}
                  </button>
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
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="deleteUser(u)"
                    >
                      Delete
                    </button>
                  }
                </div>
              </div>
            </article>

            @if (editingUserId() === u.userId) {
              <form class="dash-inline-form" (submit)="saveUserEdit(u.userId, $event)">
                <div class="dash-form-row">
                  <label class="admin-field">
                    <span>Full Name *</span>
                    <input
                      type="text"
                      [value]="editUserFullName()"
                      (input)="editUserFullName.set($any($event.target).value)"
                      minlength="2"
                      required
                    />
                  </label>
                  <label class="admin-field">
                    <span>Phone</span>
                    <input
                      type="text"
                      placeholder="+94 77 123 4567"
                      [value]="editUserPhone()"
                      (input)="editUserPhone.set($any($event.target).value)"
                    />
                  </label>
                  <label class="admin-field">
                    <span>Role</span>
                    <select
                      [value]="editUserRole()"
                      (change)="editUserRole.set($any($event.target).value)"
                      [disabled]="u.userId === auth.currentUser()?.userId"
                    >
                      <option value="CUSTOMER" [selected]="editUserRole() === 'CUSTOMER'">Customer</option>
                      <option value="HOTEL_OWNER" [selected]="editUserRole() === 'HOTEL_OWNER'">Hotel Owner</option>
                      <option value="GUIDE" [selected]="editUserRole() === 'GUIDE'">Local Guide</option>
                      <option value="ADMIN" [selected]="editUserRole() === 'ADMIN'">Admin</option>
                    </select>
                  </label>
                </div>
                <div class="dash-form-row">
                  <label class="admin-field">
                    <span>Account Status</span>
                    <select
                      [value]="editUserStatus()"
                      (change)="editUserStatus.set($any($event.target).value)"
                      [disabled]="u.userId === auth.currentUser()?.userId"
                    >
                      <option value="ACTIVE" [selected]="editUserStatus() === 'ACTIVE'">ACTIVE</option>
                      <option value="SUSPENDED" [selected]="editUserStatus() === 'SUSPENDED'">SUSPENDED</option>
                      <option value="PENDING" [selected]="editUserStatus() === 'PENDING'">PENDING</option>
                    </select>
                  </label>
                  <label class="admin-field">
                    <span>Reset Password (optional — leave blank to keep current)</span>
                    <input
                      type="password"
                      placeholder="New password (min 8 chars, letters + numbers)"
                      [value]="editUserPassword()"
                      (input)="editUserPassword.set($any($event.target).value)"
                    />
                  </label>
                </div>
                <div class="dash-btn-row">
                  <button type="submit" class="dash-btn dash-btn--approve">Save Changes</button>
                  <button type="button" class="dash-btn" (click)="editingUserId.set(null)">
                    Cancel
                  </button>
                </div>
              </form>
            }
          } @empty {
            <p>No users matched this role or search filter.</p>
          }
        </div>
      </section>

      <section id="reviews" class="dash-panel">
        <div class="dash-panel__head">
          <h2>Review Moderation Queue</h2>
          <div class="dash-tabs" role="tablist" aria-label="Filter review moderation">
            @for (tab of moderationTabs; track tab) {
              <button
                type="button"
                [class.active]="reviewFilter() === tab"
                (click)="reviewFilter.set(tab)"
              >
                {{ tab }} ({{ countReviewsByStatus(tab) }})
              </button>
            }
          </div>
        </div>

        <div class="booking-list">
          @for (rev of filteredReviews(); track rev.reviewId) {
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
                  @if (rev.moderationStatus === 'PENDING') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateReview(rev.reviewId, 'APPROVED')"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateReview(rev.reviewId, 'REJECTED')"
                    >
                      Reject
                    </button>
                  } @else if (rev.moderationStatus === 'APPROVED') {
                    <button
                      type="button"
                      class="dash-btn dash-btn--danger"
                      (click)="moderateReview(rev.reviewId, 'REJECTED')"
                    >
                      Hide Review
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="dash-btn dash-btn--approve"
                      (click)="moderateReview(rev.reviewId, 'APPROVED')"
                    >
                      Re-Approve
                    </button>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <p>No reviews in this status queue.</p>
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
  styles: `
    .admin-subhint {
      margin: 0.2rem 0 0;
      font-size: 0.82rem;
      color: var(--color-text-muted);
    }

    .admin-user-tools {
      display: flex;
      gap: 0.55rem;
      align-items: center;
      flex-wrap: wrap;
    }

    .admin-search {
      min-width: 220px;
      padding: 0.5rem 0.9rem;
      border-radius: 999px;
      border: 1px solid var(--color-border);
      background: #ffffff;
      font-size: 0.86rem;
    }

    .admin-field {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      flex: 1;
      min-width: 180px;

      span {
        font-size: 0.75rem;
        font-weight: 700;
        color: var(--color-primary-dark);
      }
    }

    .user-stats-line {
      margin: 0.25rem 0 0 !important;
      font-size: 0.78rem !important;
      color: var(--color-primary) !important;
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

  // Listing & review moderation filters ('ACTIVE' shows Pending + Approved and hides Rejected/Revoked)
  protected readonly moderationTabs: ('ACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL')[] = [
    'ACTIVE',
    'PENDING',
    'APPROVED',
    'REJECTED',
    'ALL',
  ];
  protected readonly listingFilter = signal<'ACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('ACTIVE');
  protected readonly reviewFilter = signal<'ACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('ACTIVE');

  protected readonly filteredListings = computed(() => {
    const list = this.data()?.listings ?? [];
    const f = this.listingFilter();
    if (f === 'ALL') return list;
    if (f === 'ACTIVE') return list.filter((l) => l.status !== 'REJECTED');
    return list.filter((l) => l.status === f);
  });

  protected readonly filteredReviews = computed(() => {
    const list = this.data()?.reviews ?? [];
    const f = this.reviewFilter();
    if (f === 'ALL') return list;
    if (f === 'ACTIVE') return list.filter((r) => r.moderationStatus !== 'REJECTED');
    return list.filter((r) => r.moderationStatus === f);
  });

  protected readonly showAddDest = signal(false);
  protected readonly newDestName = signal('');
  protected readonly newDestDistrict = signal('');
  protected readonly newDestCategory = signal('Hill Country');
  protected readonly newDestImage = signal('/images/nuwara-eliya-tea.jpg');
  protected readonly newDestLat = signal('');
  protected readonly newDestLng = signal('');
  protected readonly newDestDescription = signal('');

  // User Management state
  protected readonly selectedUserRole = signal<'ALL' | 'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN'>('ALL');
  protected readonly userSearch = signal('');
  protected readonly showAddUser = signal(false);
  protected readonly newUserFullName = signal('');
  protected readonly newUserEmail = signal('');
  protected readonly newUserPhone = signal('');
  protected readonly newUserRole = signal<'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN'>('HOTEL_OWNER');
  protected readonly newUserPassword = signal('');

  protected readonly editingUserId = signal<number | null>(null);
  protected readonly editUserFullName = signal('');
  protected readonly editUserPhone = signal('');
  protected readonly editUserRole = signal<'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN'>('CUSTOMER');
  protected readonly editUserStatus = signal<'ACTIVE' | 'SUSPENDED' | 'PENDING'>('ACTIVE');
  protected readonly editUserPassword = signal('');

  protected readonly filteredUsers = computed(() => {
    const users = this.data()?.users ?? [];
    const roleFilter = this.selectedUserRole();
    const q = this.userSearch().trim().toLowerCase();

    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
      );
    });
  });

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

  protected countListingsByStatus(
    status: 'ACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'
  ): number {
    const list = this.data()?.listings ?? [];
    if (status === 'ALL') return list.length;
    if (status === 'ACTIVE') return list.filter((l) => l.status !== 'REJECTED').length;
    return list.filter((l) => l.status === status).length;
  }

  protected countReviewsByStatus(
    status: 'ACTIVE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'
  ): number {
    const list = this.data()?.reviews ?? [];
    if (status === 'ALL') return list.length;
    if (status === 'ACTIVE') return list.filter((r) => r.moderationStatus !== 'REJECTED').length;
    return list.filter((r) => r.moderationStatus === status).length;
  }

  protected countUsersByRole(role: 'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE' | 'ADMIN'): number {
    return (this.data()?.users ?? []).filter((u) => u.role === role).length;
  }

  protected formatRole(role: string): string {
    switch (role) {
      case 'HOTEL_OWNER':
        return 'HOTEL OWNER';
      case 'GUIDE':
        return 'LOCAL GUIDE';
      case 'CUSTOMER':
        return 'CUSTOMER';
      default:
        return role;
    }
  }

  protected createUser(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    this.api
      .post('/admin/users', {
        fullName: this.newUserFullName(),
        email: this.newUserEmail(),
        phone: this.newUserPhone() || undefined,
        role: this.newUserRole(),
        password: this.newUserPassword(),
      })
      .subscribe({
        next: (res) => {
          this.showAddUser.set(false);
          this.newUserFullName.set('');
          this.newUserEmail.set('');
          this.newUserPhone.set('');
          this.newUserPassword.set('');
          this.toastMessage.set(res.message);
          this.loadDashboard();
        },
        error: (err: HttpErrorResponse) => {
          const body = err.error as { message?: string; details?: Record<string, string[]> } | null;
          const firstDetail = body?.details ? Object.values(body.details).flat()[0] : undefined;
          this.errorMessage.set(firstDetail ?? body?.message ?? 'Could not create user account.');
        },
      });
  }

  protected startEditUser(user: AdminUserRow): void {
    if (this.editingUserId() === user.userId) {
      this.editingUserId.set(null);
      return;
    }
    this.showAddUser.set(false);
    this.editingUserId.set(user.userId);
    this.editUserFullName.set(user.fullName);
    this.editUserPhone.set(user.phone ?? '');
    this.editUserRole.set(user.role);
    this.editUserStatus.set(user.accountStatus);
    this.editUserPassword.set('');
  }

  protected saveUserEdit(userId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    const payload: Record<string, unknown> = {
      fullName: this.editUserFullName(),
      phone: this.editUserPhone().trim() || null,
      role: this.editUserRole(),
      accountStatus: this.editUserStatus(),
    };
    if (this.editUserPassword().trim()) {
      payload['newPassword'] = this.editUserPassword().trim();
    }

    this.api.patch(`/admin/users/${userId}`, payload).subscribe({
      next: (res) => {
        this.editingUserId.set(null);
        this.editUserPassword.set('');
        this.toastMessage.set(res.message);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        const body = err.error as { message?: string; details?: Record<string, string[]> } | null;
        const firstDetail = body?.details ? Object.values(body.details).flat()[0] : undefined;
        this.errorMessage.set(firstDetail ?? body?.message ?? 'Could not update user account.');
      },
    });
  }

  protected deleteUser(user: AdminUserRow): void {
    this.errorMessage.set(null);
    this.api.delete(`/admin/users/${user.userId}`).subscribe({
      next: (res) => {
        this.toastMessage.set(res.message);
        this.loadDashboard();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not delete user account.'
        );
      },
    });
  }

  protected toggleUserStatus(userId: number, accountStatus: 'ACTIVE' | 'SUSPENDED'): void {
    this.errorMessage.set(null);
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
