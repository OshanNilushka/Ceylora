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
  imageUrl?: string | null;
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
  imports: [StatusBadge, BookingTimeline, ImageUpload, DatePipe],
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
          <div>
            <h2>Submit New Hotel Listing</h2>
            <p class="form-subhint">
              Choose an existing Sri Lankan destination or add a new city/district. New hotels go to
              Admin for quick approval before appearing publicly.
            </p>
          </div>
          <div class="location-mode-tabs" role="group" aria-label="Destination selection mode">
            <button
              type="button"
              class="dash-btn"
              [class.dash-btn--approve]="!useCustomLocation()"
              (click)="useCustomLocation.set(false)"
            >
              Existing Destination
            </button>
            <button
              type="button"
              class="dash-btn"
              [class.dash-btn--approve]="useCustomLocation()"
              (click)="useCustomLocation.set(true)"
            >
              + New City / Location
            </button>
          </div>
        </div>

        <form class="dash-inline-form" (submit)="createHotel($event)">
          @if (!useCustomLocation()) {
            <label class="form-field">
              <span>Destination / Location *</span>
              <select
                [value]="newHotelDestId()"
                (change)="onDestinationSelect($any($event.target).value)"
                required
              >
                @for (d of destinations(); track d.destinationId) {
                  <option [value]="d.destinationId" [selected]="d.destinationId === newHotelDestId()">
                    {{ d.name }} ({{ d.district }})
                  </option>
                }
                <option value="__custom__">+ Add a new city / location (not listed above)...</option>
              </select>
            </label>
          } @else {
            <div class="custom-loc-box">
              <div class="dash-form-row">
                <label class="form-field">
                  <span>New City / Location Name *</span>
                  <input
                    type="text"
                    placeholder="e.g., Kandy, Nuwara Eliya, Colombo, Negombo"
                    [value]="customCityName()"
                    (input)="customCityName.set($any($event.target).value)"
                    minlength="2"
                    required
                  />
                </label>
                <label class="form-field">
                  <span>District *</span>
                  <select
                    [value]="customDistrict()"
                    (change)="customDistrict.set($any($event.target).value)"
                    required
                  >
                    @for (dist of sriLankanDistricts; track dist) {
                      <option [value]="dist">{{ dist }} District</option>
                    }
                  </select>
                </label>
                <label class="form-field">
                  <span>Region Category</span>
                  <select
                    [value]="customCategory()"
                    (change)="customCategory.set($any($event.target).value)"
                  >
                    <option value="Hill Country">Hill Country</option>
                    <option value="Beach">Beach</option>
                    <option value="Cultural & Historical">Cultural &amp; Historical</option>
                    <option value="Wildlife">Wildlife</option>
                    <option value="Adventure">Adventure</option>
                  </select>
                </label>
              </div>
            </div>
          }

          <div class="dash-form-row">
            <label class="form-field">
              <span>Hotel Name *</span>
              <input
                type="text"
                placeholder="e.g., Ella Cloud View Villa"
                [value]="newHotelName()"
                (input)="newHotelName.set($any($event.target).value)"
                minlength="2"
                required
              />
            </label>
            <label class="form-field">
              <span>Street Address *</span>
              <input
                type="text"
                placeholder="e.g., No. 24, Waterfall Road, Ella"
                [value]="newHotelAddress()"
                (input)="newHotelAddress.set($any($event.target).value)"
                minlength="4"
                required
              />
            </label>
          </div>

          <label class="form-field">
            <span>Hotel Description * (min 10 characters)</span>
            <textarea
              rows="3"
              placeholder="Describe your hotel, views, amenities, and guest experience..."
              [value]="newHotelDescription()"
              (input)="newHotelDescription.set($any($event.target).value)"
              minlength="10"
              required
            ></textarea>
          </label>

          <app-image-upload
            label="Hotel Cover Photo"
            [value]="newHotelImage()"
            fallbackImage="/images/boutique-hotel.jpg"
            [presets]="hotelPresets"
            (valueChange)="newHotelImage.set($event)"
          />

          <div class="starter-room-box">
            <label class="starter-room-toggle">
              <input
                type="checkbox"
                [checked]="includeStarterRoom()"
                (change)="includeStarterRoom.set($any($event.target).checked)"
              />
              <span>Also add the first room type now (optional)</span>
            </label>

            @if (includeStarterRoom()) {
              <div class="dash-form-row" style="margin-top: 0.75rem">
                <label class="form-field">
                  <span>Room Type *</span>
                  <input
                    type="text"
                    placeholder="e.g., Deluxe Double Room"
                    [value]="starterRoomType()"
                    (input)="starterRoomType.set($any($event.target).value)"
                    minlength="2"
                    required
                  />
                </label>
                <label class="form-field">
                  <span>Max Guests *</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    [value]="starterRoomCapacity()"
                    (input)="starterRoomCapacity.set(+$any($event.target).value)"
                    required
                  />
                </label>
                <label class="form-field">
                  <span>Price / Night (LKR) *</span>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    [value]="starterRoomPrice()"
                    (input)="starterRoomPrice.set(+$any($event.target).value)"
                    required
                  />
                </label>
              </div>
              <label class="form-field" style="margin-top: 0.5rem">
                <span>Room Facilities (comma-separated)</span>
                <input
                  type="text"
                  placeholder="Free Wi-Fi, Breakfast Included, A/C, Balcony"
                  [value]="starterRoomFacilities()"
                  (input)="starterRoomFacilities.set($any($event.target).value)"
                />
              </label>
            }
          </div>

          <div class="dash-btn-row">
            <button
              type="submit"
              class="dash-btn dash-btn--approve"
              [disabled]="isSubmittingHotel()"
            >
              {{ isSubmittingHotel() ? 'Submitting Hotel...' : 'Submit Hotel for Approval' }}
            </button>
            <button type="button" class="dash-btn" (click)="showCreateHotel.set(false)">
              Cancel
            </button>
          </div>
        </form>
      </section>
    }

    @if (showAddRoom()) {
      <section class="dash-panel">
        <div class="dash-panel__head">
          <div>
            <h2>Add Room to Your Hotel</h2>
            <p class="form-subhint">
              Select one of your hotels and enter room capacity, nightly LKR rate, and guest facilities.
            </p>
          </div>
          <button
            type="button"
            class="dash-btn"
            (click)="showAddRoom.set(false); showCreateHotel.set(true)"
          >
            + Add Another Hotel
          </button>
        </div>

        @if (hotels().length === 0) {
          <div class="empty-hotel-callout">
            <p>
              <strong>No hotels found under your account yet.</strong> Create your first hotel
              listing before adding room types.
            </p>
            <button
              type="button"
              class="dash-btn dash-btn--approve"
              (click)="showAddRoom.set(false); showCreateHotel.set(true)"
            >
              + Create My First Hotel
            </button>
          </div>
        } @else {
          <form class="dash-inline-form" (submit)="addRoom($event)">
            <div class="dash-form-row">
              <label class="form-field">
                <span>Select Hotel *</span>
                <select
                  [value]="selectedHotelId()"
                  (change)="selectedHotelId.set(+$any($event.target).value)"
                  required
                >
                  @for (h of hotels(); track h.hotelId) {
                    <option [value]="h.hotelId" [selected]="h.hotelId === selectedHotelId()">
                      {{ h.name }} · {{ h.destination.name }} ({{ h.approvalStatus }})
                    </option>
                  }
                </select>
              </label>
              <label class="form-field">
                <span>Room Type *</span>
                <input
                  type="text"
                  placeholder="e.g., Sunset Ocean Suite, Deluxe Mountain Villa"
                  [value]="newRoomType()"
                  (input)="newRoomType.set($any($event.target).value)"
                  minlength="2"
                  required
                />
              </label>
            </div>

            <div class="dash-form-row">
              <label class="form-field">
                <span>Max Guests (Capacity) *</span>
                <input
                  type="number"
                  min="1"
                  max="20"
                  placeholder="e.g., 2"
                  [value]="newRoomCapacity()"
                  (input)="newRoomCapacity.set(+$any($event.target).value)"
                  required
                />
              </label>
              <label class="form-field">
                <span>Price per Night (LKR) *</span>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  placeholder="e.g., 32000"
                  [value]="newRoomPrice()"
                  (input)="newRoomPrice.set(+$any($event.target).value)"
                  required
                />
              </label>
            </div>

            <label class="form-field">
              <span>Room Facilities (comma-separated)</span>
              <input
                type="text"
                placeholder="e.g., Free Wi-Fi, Breakfast Included, Mountain View, A/C"
                [value]="newRoomFacilities()"
                (input)="newRoomFacilities.set($any($event.target).value)"
              />
            </label>

            <div class="dash-btn-row">
              <button
                type="submit"
                class="dash-btn dash-btn--approve"
                [disabled]="isSubmittingRoom()"
              >
                {{ isSubmittingRoom() ? 'Saving Room...' : 'Save Room Listing' }}
              </button>
              <button type="button" class="dash-btn" (click)="showAddRoom.set(false)">
                Cancel
              </button>
            </div>
          </form>
        }
      </section>
    }

    <section id="reservations" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Incoming Room Booking Requests</h2>
      </div>

      <div class="booking-list">
        @for (req of reservations(); track req.bookingReference) {
          <article class="booking-row">
            <img [src]="api.resolveImageUrl(req.imageUrl, '/images/boutique-hotel.jpg')" [alt]="req.title" class="booking-row__thumb" />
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
              <div class="dash-btn-row">
                <button
                  type="button"
                  class="dash-btn"
                  (click)="historyRef.set(historyRef() === req.bookingReference ? null : req.bookingReference)"
                >
                  {{ historyRef() === req.bookingReference ? 'Hide History' : 'History' }}
                </button>
                @if (req.status === 'PENDING') {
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
            </div>
          </article>
          @if (historyRef() === req.bookingReference) {
            <app-booking-timeline [bookingReference]="req.bookingReference" />
          }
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
                [src]="api.resolveImageUrl(hotel.imageUrl || hotel.destination.images[0]?.imageUrl, '/images/boutique-hotel.jpg')"
                [alt]="hotel.name"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ hotel.approvalStatus }}</span>
            </div>
            <div class="dash-card__body">
              <div style="display: flex; justify-content: space-between; align-items: start; gap: 0.5rem">
                <div>
                  <h3>{{ hotel.name }}</h3>
                  <p>{{ hotel.destination.name }} · {{ hotel.address }}</p>
                </div>
                <div class="dash-btn-row">
                  <button type="button" class="dash-btn" (click)="openAddRoomForHotel(hotel.hotelId)">
                    + Add Room
                  </button>
                  <button type="button" class="dash-btn" (click)="startEditHotel(hotel)">
                    {{ editingHotelId() === hotel.hotelId ? 'Close' : 'Edit Hotel' }}
                  </button>
                </div>
              </div>

              @if (hotel.approvalStatus === 'PENDING') {
                <p
                  style="
                    margin: 0.45rem 0;
                    padding: 0.45rem 0.65rem;
                    border-radius: 0.5rem;
                    background: #fef9c3;
                    color: #854d0e;
                    font-size: 0.78rem;
                    font-weight: 600;
                  "
                >
                  Pending Admin approval — once approved by Admin, this hotel becomes visible on the
                  Customer Dashboard &amp; public Hotels page.
                </p>
              }

              @if (editingHotelId() === hotel.hotelId) {
                <form class="dash-inline-form" (submit)="saveHotelEdit(hotel.hotelId, $event)">
                  <input
                    type="text"
                    placeholder="Hotel Name"
                    [value]="editHotelName()"
                    (input)="editHotelName.set($any($event.target).value)"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Address"
                    [value]="editHotelAddress()"
                    (input)="editHotelAddress.set($any($event.target).value)"
                    required
                  />
                  <textarea
                    rows="2"
                    placeholder="Hotel description..."
                    [value]="editHotelDescription()"
                    (input)="editHotelDescription.set($any($event.target).value)"
                    minlength="10"
                    required
                  ></textarea>
                  <app-image-upload
                    label="Update Hotel Photo"
                    [value]="editHotelImage()"
                    fallbackImage="/images/boutique-hotel.jpg"
                    [presets]="hotelPresets"
                    (valueChange)="editHotelImage.set($event)"
                  />
                  <div class="dash-btn-row">
                    <button type="submit" class="dash-btn dash-btn--approve">Save Hotel</button>
                    <button type="button" class="dash-btn" (click)="editingHotelId.set(null)">
                      Cancel
                    </button>
                  </div>
                </form>
              }

              @for (room of hotel.rooms; track room.roomId) {
                <div class="dash-card__footer">
                  <div>
                    <strong>{{ room.roomType }}</strong>
                    <div style="font-size: 0.76rem; color: var(--color-text-muted)">
                      LKR {{ (+room.pricePerNight).toLocaleString() }}/night · Max {{ room.capacity }}
                    </div>
                  </div>
                  <div class="dash-btn-row">
                    <button type="button" class="dash-btn" (click)="startEditRoom(room)">
                      {{ editingRoomId() === room.roomId ? 'Close' : 'Edit' }}
                    </button>
                    <button
                      type="button"
                      class="dash-btn"
                      (click)="toggleRoomAvailability(room)"
                    >
                      {{ room.activeStatus ? 'Active · Pause' : 'Paused · Activate' }}
                    </button>
                  </div>
                </div>

                @if (editingRoomId() === room.roomId) {
                  <form class="dash-inline-form" (submit)="saveRoomEdit(room.roomId, $event)">
                    <div class="dash-form-row">
                      <input
                        type="text"
                        placeholder="Room Type"
                        [value]="editRoomType()"
                        (input)="editRoomType.set($any($event.target).value)"
                        required
                      />
                      <input
                        type="number"
                        min="1"
                        max="20"
                        placeholder="Capacity"
                        [value]="editRoomCapacity()"
                        (input)="editRoomCapacity.set(+$any($event.target).value)"
                        required
                      />
                      <input
                        type="number"
                        min="1000"
                        step="500"
                        placeholder="Price / Night (LKR)"
                        [value]="editRoomPrice()"
                        (input)="editRoomPrice.set(+$any($event.target).value)"
                        required
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Facilities (comma-separated)"
                      [value]="editRoomFacilities()"
                      (input)="editRoomFacilities.set($any($event.target).value)"
                    />
                    <div class="dash-btn-row">
                      <button type="submit" class="dash-btn dash-btn--approve">Save Room</button>
                      <button type="button" class="dash-btn" (click)="editingRoomId.set(null)">
                        Cancel
                      </button>
                    </div>
                  </form>
                }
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
        <div>
          <h2>Published Hotels Across Ceylora ({{ publicHotels().length }})</h2>
          <p class="form-subhint">
            Live approved stays across Sri Lanka (read-only view · you can edit your own hotels above).
          </p>
        </div>
      </div>
      <div class="dash-photo-grid">
        @for (pub of publicHotels(); track pub.hotelId) {
          <article class="dash-card">
            <div class="dash-card__media">
              <img
                [src]="api.resolveImageUrl(pub.imageUrl || pub.destination.images[0]?.imageUrl, '/images/boutique-hotel.jpg')"
                [alt]="pub.name"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ pub.destination.district }} District</span>
            </div>
            <div class="dash-card__body">
              <h3>{{ pub.name }}</h3>
              <p>{{ pub.destination.name }} · {{ pub.address }}</p>
              <div class="dash-card__footer">
                @if (pub.rooms[0]; as lowest) {
                  <strong>From LKR {{ (+lowest.pricePerNight).toLocaleString() }}/night</strong>
                } @else {
                  <strong>{{ pub.rooms.length }} Rooms</strong>
                }
                <small style="color: var(--color-primary); font-weight: 600">Approved</small>
              </div>
            </div>
          </article>
        } @empty {
          <p>No published hotels available yet.</p>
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
  styles: `
    .form-subhint {
      margin: 0.2rem 0 0;
      font-size: 0.82rem;
      color: var(--color-text-muted);
    }

    .location-mode-tabs {
      display: flex;
      gap: 0.45rem;
      flex-wrap: wrap;
    }

    .form-field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      flex: 1;
      min-width: 200px;

      span {
        font-size: 0.76rem;
        font-weight: 700;
        color: var(--color-primary-dark);
        letter-spacing: 0.02em;
      }
    }

    .custom-loc-box {
      padding: 0.85rem;
      border-radius: 0.75rem;
      background: #eef6f6;
      border: 1px solid #c5dede;
    }

    .starter-room-box {
      padding: 0.85rem;
      border-radius: 0.75rem;
      background: #ffffff;
      border: 1px solid var(--color-border);
    }

    .starter-room-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--color-primary-dark);
      cursor: pointer;

      input[type='checkbox'] {
        width: 16px;
        height: 16px;
        accent-color: var(--color-primary);
      }
    }

    .empty-hotel-callout {
      padding: 1.1rem 1.25rem;
      border-radius: 0.85rem;
      background: #eef6f6;
      border: 1px dashed #9fc5c6;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;

      p {
        margin: 0;
        font-size: 0.9rem;
        color: var(--color-primary-dark);
      }
    }
  `,
})
export class HotelOwnerDashboard implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly hotelPresets: ImagePresetOption[] = [
    { label: 'Boutique Eco-Resort Pool', url: '/images/boutique-hotel.jpg' },
    { label: 'Luxury Villa Suite', url: '/images/luxury-villa-suite.jpg' },
    { label: 'Ella Tea Valley View', url: '/images/ella-nine-arches.jpg' },
    { label: 'Galle Fort Heritage Stay', url: '/images/galle-fort.jpg' },
    { label: 'Mirissa Beachfront Villa', url: '/images/mirissa-beach.jpg' },
  ];

  protected readonly hotels = signal<OwnerHotel[]>([]);
  protected readonly publicHotels = signal<OwnerHotel[]>([]);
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
  protected readonly historyRef = signal<string | null>(null);

  protected readonly sriLankanDistricts = [
    'Colombo',
    'Kandy',
    'Galle',
    'Matale',
    'Badulla',
    'Nuwara Eliya',
    'Matara',
    'Hambantota',
    'Gampaha',
    'Kalutara',
    'Anuradhapura',
    'Polonnaruwa',
    'Trincomalee',
    'Batticaloa',
    'Ampara',
    'Jaffna',
    'Kurunegala',
    'Puttalam',
    'Ratnapura',
    'Kegalle',
    'Monaragala',
    'Mannar',
    'Vavuniya',
    'Kilinochchi',
    'Mullaitivu',
  ];

  // New hotel fields
  protected readonly useCustomLocation = signal(false);
  protected readonly newHotelDestId = signal(1);
  protected readonly customCityName = signal('');
  protected readonly customDistrict = signal('Kandy');
  protected readonly customCategory = signal('Hill Country');
  protected readonly newHotelName = signal('');
  protected readonly newHotelAddress = signal('');
  protected readonly newHotelDescription = signal('');
  protected readonly newHotelImage = signal('/images/boutique-hotel.jpg');
  protected readonly includeStarterRoom = signal(false);
  protected readonly starterRoomType = signal('Deluxe Double Room');
  protected readonly starterRoomCapacity = signal(2);
  protected readonly starterRoomPrice = signal(28000);
  protected readonly starterRoomFacilities = signal('Free Wi-Fi, Breakfast Included, A/C');
  protected readonly isSubmittingHotel = signal(false);

  // New room fields
  protected readonly selectedHotelId = signal(0);
  protected readonly newRoomType = signal('');
  protected readonly newRoomCapacity = signal(2);
  protected readonly newRoomPrice = signal(32000);
  protected readonly newRoomFacilities = signal('Free Wi-Fi, Breakfast Included, Mountain View');
  protected readonly isSubmittingRoom = signal(false);

  // Inline edit hotel state
  protected readonly editingHotelId = signal<number | null>(null);
  protected readonly editHotelName = signal('');
  protected readonly editHotelAddress = signal('');
  protected readonly editHotelDescription = signal('');
  protected readonly editHotelImage = signal('');

  // Inline edit room state
  protected readonly editingRoomId = signal<number | null>(null);
  protected readonly editRoomType = signal('');
  protected readonly editRoomCapacity = signal(2);
  protected readonly editRoomPrice = signal(30000);
  protected readonly editRoomFacilities = signal('');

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

  protected onDestinationSelect(value: string): void {
    if (value === '__custom__') {
      this.useCustomLocation.set(true);
      return;
    }
    this.newHotelDestId.set(Number(value));
  }

  protected createHotel(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.isSubmittingHotel.set(true);

    const payload: Record<string, unknown> = {
      name: this.newHotelName(),
      address: this.newHotelAddress(),
      description: this.newHotelDescription(),
      imageUrl: this.newHotelImage() || undefined,
    };

    if (this.useCustomLocation()) {
      payload['customLocation'] = {
        name: this.customCityName(),
        district: this.customDistrict(),
        category: this.customCategory(),
      };
    } else {
      payload['destinationId'] = this.newHotelDestId();
    }

    if (this.includeStarterRoom()) {
      payload['initialRoom'] = {
        roomType: this.starterRoomType(),
        capacity: this.starterRoomCapacity(),
        pricePerNight: this.starterRoomPrice(),
        facilities: this.starterRoomFacilities()
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    }

    this.api
      .post('/hotels', payload)
      .subscribe({
        next: (res) => {
          this.isSubmittingHotel.set(false);
          this.showCreateHotel.set(false);
          this.useCustomLocation.set(false);
          this.customCityName.set('');
          this.newHotelName.set('');
          this.newHotelAddress.set('');
          this.newHotelDescription.set('');
          this.newHotelImage.set('/images/boutique-hotel.jpg');
          this.includeStarterRoom.set(false);
          this.toastMessage.set(res.message);
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmittingHotel.set(false);
          const body = err.error as { message?: string; details?: Record<string, string[]> } | null;
          const firstDetail = body?.details
            ? Object.values(body.details).flat()[0]
            : undefined;
          this.errorMessage.set(firstDetail ?? body?.message ?? 'Could not create hotel.');
        },
      });
  }

  protected openAddRoomForHotel(hotelId: number): void {
    this.selectedHotelId.set(hotelId);
    this.showCreateHotel.set(false);
    this.showAddRoom.set(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  protected addRoom(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);

    const targetHotelId = this.selectedHotelId() || this.hotels()[0]?.hotelId || 0;
    if (!targetHotelId) {
      this.errorMessage.set('Please create a hotel first before adding a room.');
      return;
    }

    this.isSubmittingRoom.set(true);

    const facilities = this.newRoomFacilities()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.api
      .post('/rooms', {
        hotelId: targetHotelId,
        roomType: this.newRoomType(),
        capacity: this.newRoomCapacity(),
        pricePerNight: this.newRoomPrice(),
        facilities,
      })
      .subscribe({
        next: () => {
          this.isSubmittingRoom.set(false);
          this.showAddRoom.set(false);
          this.newRoomType.set('');
          this.toastMessage.set('Room added successfully!');
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmittingRoom.set(false);
          const body = err.error as { message?: string; details?: Record<string, string[]> } | null;
          const firstDetail = body?.details
            ? Object.values(body.details).flat()[0]
            : undefined;
          this.errorMessage.set(firstDetail ?? body?.message ?? 'Could not create room.');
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

  protected startEditHotel(hotel: OwnerHotel): void {
    if (this.editingHotelId() === hotel.hotelId) {
      this.editingHotelId.set(null);
      return;
    }
    this.editingHotelId.set(hotel.hotelId);
    this.editHotelName.set(hotel.name);
    this.editHotelAddress.set(hotel.address);
    this.editHotelDescription.set(hotel.description);
    this.editHotelImage.set(hotel.imageUrl ?? hotel.destination.images[0]?.imageUrl ?? '');
  }

  protected saveHotelEdit(hotelId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.api
      .patch(`/hotels/${hotelId}`, {
        name: this.editHotelName(),
        address: this.editHotelAddress(),
        description: this.editHotelDescription(),
        imageUrl: this.editHotelImage() || null,
      })
      .subscribe({
        next: () => {
          this.editingHotelId.set(null);
          this.toastMessage.set('Hotel details updated in PostgreSQL.');
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not update hotel.'
          );
        },
      });
  }

  protected startEditRoom(room: OwnerRoom): void {
    if (this.editingRoomId() === room.roomId) {
      this.editingRoomId.set(null);
      return;
    }
    this.editingRoomId.set(room.roomId);
    this.editRoomType.set(room.roomType);
    this.editRoomCapacity.set(room.capacity);
    this.editRoomPrice.set(Number(room.pricePerNight));
    this.editRoomFacilities.set(room.facilities.join(', '));
  }

  protected saveRoomEdit(roomId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    const facilities = this.editRoomFacilities()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.api
      .patch(`/rooms/${roomId}`, {
        roomType: this.editRoomType(),
        capacity: this.editRoomCapacity(),
        pricePerNight: this.editRoomPrice(),
        facilities,
      })
      .subscribe({
        next: () => {
          this.editingRoomId.set(null);
          this.toastMessage.set('Room price & details updated in PostgreSQL.');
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
        if (list.length > 0 && !list.some((h) => h.hotelId === this.selectedHotelId())) {
          this.selectedHotelId.set(list[0].hotelId);
        }
      },
    });

    this.api.get<OwnerHotel[]>('/hotels', { limit: 50 }).subscribe({
      next: (res) => {
        this.publicHotels.set(res.data ?? []);
      },
    });

    this.api.get<OwnerDestination[]>('/destinations', { limit: 50 }).subscribe({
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
